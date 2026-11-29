// otto-capture — whole-desktop recorder and Vision OCR.
//
// No app allowlist. Video is every display. System audio is the mix of
// whatever is playing; if that cannot attach to a full-display stream, the
// helper retries with every running app ScreenCaptureKit reports.
// Built to <otto-home>/.otto-runtime/otto-capture on first use.
import AppKit
import AVFoundation
import CoreGraphics
import CoreImage
import CoreMedia
import CoreVideo
import Foundation
import ScreenCaptureKit
import Vision

@main
struct OttoCaptureMain {
    static func main() async {
        let args = CommandLine.arguments
        do {
            if args.count >= 2 && args[1] == "ocr" {
                let frames = try expect(args, "--frames")
                let out = try expect(args, "--out")
                try writeOcr(frames: URL(fileURLWithPath: frames), out: URL(fileURLWithPath: out))
                return
            }
            if args.count >= 2 && args[1] == "record" {
                let out = try expect(args, "--out")
                let profile = (try? expect(args, "--profile")) ?? "sparse"
                let idleRaw = (try? expect(args, "--idle-minutes")) ?? "10"
                let idleMinutes = Int(idleRaw) ?? 10
                let dir = URL(fileURLWithPath: out, isDirectory: true)
                if #available(macOS 13.0, *) {
                    let recorder = Recorder(
                        outDir: dir,
                        profile: profile == "full" ? "full" : "sparse",
                        idleMinutes: max(0, idleMinutes)
                    )
                    try await recorder.run()
                } else {
                    fail(dir, "otto-capture record needs macOS 13 or newer for system audio")
                }
                return
            }
            fputs("usage: otto-capture record --out DIR [--profile sparse|full] [--idle-minutes N]\n       otto-capture ocr --frames DIR --out FILE\n", stderr)
            exit(2)
        } catch {
            let dir = (try? expect(args, "--out")).map { URL(fileURLWithPath: $0, isDirectory: true) }
            let message = "\(error)"
            if let dir {
                fail(dir, message)
            }
            fputs(message + "\n", stderr)
            exit(1)
        }
    }
}

private func expect(_ args: [String], _ flag: String) throws -> String {
    guard let i = args.firstIndex(of: flag), i + 1 < args.count else {
        throw CaptureError("missing \(flag)")
    }
    return args[i + 1]
}

private struct CaptureError: Error, CustomStringConvertible {
    let description: String
    init(_ description: String) { self.description = description }
}

private func fail(_ outDir: URL, _ message: String) -> Never {
    let url = outDir.appendingPathComponent("capture-error.txt")
    try? message.write(to: url, atomically: true, encoding: .utf8)
    fputs(message + "\n", stderr)
    fflush(stderr)
    exit(1)
}

private func log(_ message: String) {
    print(message)
    fflush(stdout)
}

/// Tracks when a meeting surface is on screen and when the computer is idle.
/// Capture itself stays whole-desktop. These signals only decide when to stop
/// and which span the brief should use.
final class ActivityTracker {
    let started: Date
    private let lock = NSLock()
    private let iso: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()
    private var lastInputAt: Date?
    private var lastScreenAt: Date?
    private var lastAudioAt: Date?
    private var audioObserved = false
    private var meetingOpen = false
    private var sawMeeting = false
    private var firstMeetingAt: Date?
    private var lastMeetingAt: Date?
    private var meetingEvidence: String?
    private(set) var autoStopped = false

    init(started: Date) {
        self.started = started
    }

    func noteScreen() {
        lock.lock()
        lastScreenAt = Date()
        lock.unlock()
    }

    func noteLevel(_ rms: Float) {
        lock.lock()
        audioObserved = true
        if rms >= 0.02 {
            lastAudioAt = Date()
        }
        lock.unlock()
    }

    func noteInput(secondsAgo: Double) {
        guard secondsAgo >= 0, secondsAgo.isFinite else { return }
        lock.lock()
        lastInputAt = Date().addingTimeInterval(-secondsAgo)
        lock.unlock()
    }

    func noteMeeting(evidence: String?) {
        lock.lock()
        let wasOpen = meetingOpen
        if let evidence, !evidence.isEmpty {
            meetingOpen = true
            sawMeeting = true
            let now = Date()
            if firstMeetingAt == nil { firstMeetingAt = now }
            lastMeetingAt = now
            meetingEvidence = evidence
        } else {
            meetingOpen = false
        }
        let opened = !wasOpen && meetingOpen
        let closed = wasOpen && !meetingOpen
        let label = meetingEvidence ?? ""
        lock.unlock()
        if opened { log("meeting on screen: \(label)") }
        if closed { log("meeting surface left the screen") }
    }

    func idleExceeded(limit: TimeInterval) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        if meetingOpen { return false }
        var last = started
        if let t = lastInputAt, t > last { last = t }
        if let t = lastScreenAt, t > last { last = t }
        if audioObserved, let t = lastAudioAt, t > last { last = t }
        return Date().timeIntervalSince(last) >= limit
    }

    func markAutoStopped() {
        lock.lock()
        autoStopped = true
        lock.unlock()
    }

    func write(to url: URL, idleMinutes: Int) {
        lock.lock()
        let payload: [String: Any] = [
            "version": 1,
            "idleMinutes": idleMinutes,
            "autoStopped": autoStopped,
            "startedAt": iso.string(from: started),
            "stoppedAt": iso.string(from: Date()),
            "lastInputAt": jsonDate(lastInputAt),
            "lastScreenChangeAt": jsonDate(lastScreenAt),
            "lastAudioAt": jsonDate(lastAudioAt),
            "audioObserved": audioObserved,
            "sawMeeting": sawMeeting,
            "meetingOpenAtStop": meetingOpen,
            "firstMeetingAt": jsonDate(firstMeetingAt),
            "lastMeetingAt": jsonDate(lastMeetingAt),
            "meetingEvidence": meetingEvidence ?? NSNull(),
        ]
        lock.unlock()
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys]) else {
            return
        }
        try? data.write(to: url)
    }

    private func jsonDate(_ date: Date?) -> Any {
        guard let date else { return NSNull() }
        return iso.string(from: date)
    }
}

private func secondsSinceUserInput() -> Double {
    let types: [CGEventType] = [
        .mouseMoved, .leftMouseDown, .rightMouseDown, .otherMouseDown,
        .leftMouseDragged, .keyDown, .scrollWheel, .flagsChanged,
    ]
    var best = Double.greatestFiniteMagnitude
    for kind in types {
        let seconds = CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: kind)
        if seconds >= 0 && seconds < best { best = seconds }
    }
    return best == Double.greatestFiniteMagnitude ? -1 : best
}

private func currentMeetingEvidence() -> String? {
    guard let rows = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] else {
        return nil
    }
    let ownerKey = kCGWindowOwnerName as String
    let nameKey = kCGWindowName as String
    let layerKey = kCGWindowLayer as String
    for row in rows {
        let layer = (row[layerKey] as? NSNumber)?.intValue ?? 0
        if layer != 0 { continue }
        let owner = row[ownerKey] as? String ?? ""
        let title = row[nameKey] as? String ?? ""
        if let hit = meetingEvidence(owner: owner, title: title) {
            return hit
        }
    }
    return nil
}

/// Best-effort "a call is on screen", not a capture allowlist. A quiet meeting
/// whose title still matches keeps recording. Anything else stops on idle.
private func meetingEvidence(owner: String, title: String) -> String? {
    let ownerTrimmed = owner.trimmingCharacters(in: .whitespacesAndNewlines)
    let titleTrimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
    if ownerTrimmed.isEmpty && titleTrimmed.isEmpty { return nil }
    let blob = "\(ownerTrimmed) \(titleTrimmed)".lowercased()
    if blob.range(of: #"meet\s*[-–—]"#, options: .regularExpression) != nil {
        return evidenceLine(ownerTrimmed, titleTrimmed)
    }
    let needles = [
        "zoom meeting", "zoom webinar", "google meet", "webex meeting",
        "facetime", "bluejeans", "amazon chime", "gotomeeting", "goto meeting",
        "slack huddle",
    ]
    for needle in needles where blob.contains(needle) {
        return evidenceLine(ownerTrimmed, titleTrimmed)
    }
    if blob.contains("teams") && (blob.contains(" call") || blob.contains("meeting")) {
        return evidenceLine(ownerTrimmed, titleTrimmed)
    }
    return nil
}

private func evidenceLine(_ owner: String, _ title: String) -> String {
    let line = [owner, title].filter { !$0.isEmpty }.joined(separator: " — ")
    if line.count <= 180 { return line }
    return String(line.prefix(180))
}

@available(macOS 13.0, *)
final class Recorder: NSObject, SCStreamDelegate {
    let outDir: URL
    let profile: String
    let framesDir: URL
    let started = Date()
    let idleMinutes: Int
    private var videoSinks: [ScreenSink] = []
    private var audioSink: AudioSink?
    private var micEngine: MicEngine?
    private let stop = StopWatch()
    private lazy var tracker = ActivityTracker(started: started)

    init(outDir: URL, profile: String, idleMinutes: Int) {
        self.outDir = outDir
        self.profile = profile
        self.idleMinutes = idleMinutes
        self.framesDir = outDir.appendingPathComponent("frames", isDirectory: true)
        super.init()
    }

    func run() async throws {
        try FileManager.default.createDirectory(at: framesDir, withIntermediateDirectories: true)
        stop.arm()
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
        if content.displays.isEmpty {
            fail(outDir, "ScreenCaptureKit reported no displays. Grant Screen Recording to otto-capture and start again.")
        }
        for (index, display) in content.displays.enumerated() {
            let sink = ScreenSink(index: index, display: display, framesDir: framesDir, outDir: outDir, profile: profile, started: started, tracker: tracker, delegate: self)
            try await sink.start()
            videoSinks.append(sink)
        }
        log("video displays \(content.displays.count)")
        audioSink = await AudioSink.start(content: content, outDir: outDir, delegate: self) { [weak self] level in
            self?.tracker.noteLevel(level)
        }
        if audioSink?.capturesMicrophone != true {
            await startMicEngine()
        }
        log("READY")
        if idleMinutes > 0 {
            log("idle auto-stop after \(idleMinutes) minutes with no meeting on screen and no computer activity")
        }
        await withTaskGroup(of: Void.self) { group in
            group.addTask { await self.stop.wait() }
            if self.idleMinutes > 0 {
                group.addTask { await self.watchIdle() }
            }
            await group.next()
            group.cancelAll()
        }
        log("stopping")
        tracker.write(to: outDir.appendingPathComponent("activity.json"), idleMinutes: idleMinutes)
        for sink in videoSinks {
            await sink.stop()
        }
        await audioSink?.stop()
        micEngine?.stop()
        log("stopped")
    }

    private func watchIdle() async {
        let limit = Double(idleMinutes * 60)
        while !Task.isCancelled {
            try? await Task.sleep(nanoseconds: 5_000_000_000)
            if Task.isCancelled || stop.isFired { return }
            tracker.noteInput(secondsAgo: secondsSinceUserInput())
            tracker.noteMeeting(evidence: currentMeetingEvidence())
            if tracker.idleExceeded(limit: limit) {
                tracker.markAutoStopped()
                log("idle for \(idleMinutes) minutes with no meeting on screen; stopping")
                stop.fire()
                return
            }
        }
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        log("stream ended: \(error.localizedDescription)")
        stop.fire()
    }

    private func startMicEngine() async {
        let granted = await withCheckedContinuation { (cont: CheckedContinuation<Bool, Never>) in
            AVCaptureDevice.requestAccess(for: .audio) { cont.resume(returning: $0) }
        }
        guard granted else {
            log("microphone permission denied; continuing without mic")
            return
        }
        let engine = MicEngine()
        do {
            try engine.start(directory: outDir) { [weak self] level in
                self?.tracker.noteLevel(level)
            }
            micEngine = engine
            log("microphone via input device")
        } catch {
            log("microphone unavailable: \(error.localizedDescription)")
        }
    }
}

@available(macOS 13.0, *)
final class ScreenSink: NSObject, SCStreamOutput {
    let index: Int
    let stream: SCStream
    private let framesDir: URL
    private let profile: String
    private let started: Date
    private let context = CIContext(options: nil)
    private let queue: DispatchQueue
    private var lastHash: UInt64?
    private var lastMean = 0
    private var lastSaved: Date?
    private var mp4: Mp4Writer?
    private var loggedVideo = false
    private let tracker: ActivityTracker

    init(index: Int, display: SCDisplay, framesDir: URL, outDir: URL, profile: String, started: Date, tracker: ActivityTracker, delegate: SCStreamDelegate) {
        self.index = index
        self.framesDir = framesDir
        self.profile = profile
        self.started = started
        self.tracker = tracker
        let size = evenScaled(width: Int(display.width), height: Int(display.height), maxSide: 1280)
        let config = SCStreamConfiguration()
        config.width = size.0
        config.height = size.1
        config.pixelFormat = kCVPixelFormatType_32BGRA
        config.showsCursor = true
        config.queueDepth = 3
        config.minimumFrameInterval = CMTime(value: 1, timescale: profile == "full" ? 5 : 1)
        config.capturesAudio = false
        let filter = SCContentFilter(display: display, excludingWindows: [])
        queue = DispatchQueue(label: "otto.capture.video.\(index)")
        stream = SCStream(filter: filter, configuration: config, delegate: delegate)
        super.init()
        if profile == "full" {
            mp4 = Mp4Writer(url: outDir.appendingPathComponent("full-d\(index).mp4"))
        }
    }

    func start() async throws {
        try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
        try await stream.startCapture()
    }

    func stop() async {
        try? await stream.stopCapture()
        await mp4?.finish()
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, let image = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        if profile == "full" {
            mp4?.append(image, at: CMSampleBufferGetPresentationTimeStamp(sampleBuffer))
        }
        let mark = signature(image)
        let now = Date()
        let changed = lastHash == nil || hamming(lastHash!, mark.hash) > 5 || abs(mark.mean - lastMean) > 12
        let heartbeat = lastSaved == nil || now.timeIntervalSince(lastSaved!) >= 30
        guard changed || heartbeat else { return }
        if changed { tracker.noteScreen() }
        let ms = max(0, Int(now.timeIntervalSince(started) * 1000))
        let url = framesDir.appendingPathComponent(String(format: "d%d-t%09d.jpg", index, ms))
        if !writeJpeg(image, to: url) && !loggedVideo {
            loggedVideo = true
            log("jpeg encode failed for display \(index)")
        }
        lastHash = mark.hash
        lastMean = mark.mean
        lastSaved = now
    }

    private func signature(_ buffer: CVPixelBuffer) -> (hash: UInt64, mean: Int) {
        let ci = CIImage(cvPixelBuffer: buffer)
        let extent = ci.extent
        guard extent.width > 1, extent.height > 1 else { return (0, 0) }
        let scaled = ci
            .transformed(by: CGAffineTransform(translationX: -extent.origin.x, y: -extent.origin.y))
            .transformed(by: CGAffineTransform(scaleX: 9.0 / extent.width, y: 8.0 / extent.height))
        let shifted = scaled.transformed(by: CGAffineTransform(translationX: -scaled.extent.origin.x, y: -scaled.extent.origin.y))
        var pixels = [UInt8](repeating: 0, count: 72)
        pixels.withUnsafeMutableBytes { raw in
            guard let base = raw.baseAddress else { return }
            context.render(shifted, toBitmap: base, rowBytes: 9, bounds: CGRect(x: 0, y: 0, width: 9, height: 8), format: .L8, colorSpace: CGColorSpaceCreateDeviceGray())
        }
        var hash: UInt64 = 0
        var sum = 0
        for y in 0..<8 {
            for x in 0..<8 {
                hash <<= 1
                if pixels[y * 9 + x] < pixels[y * 9 + x + 1] { hash |= 1 }
                sum += Int(pixels[y * 9 + x])
            }
            sum += Int(pixels[y * 9 + 8])
        }
        return (hash, pixels.isEmpty ? 0 : sum / pixels.count)
    }

    private func writeJpeg(_ buffer: CVPixelBuffer, to url: URL) -> Bool {
        let ci = CIImage(cvPixelBuffer: buffer)
        let options: [CIImageRepresentationOption: Any] = [
            CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): 0.6,
        ]
        guard let data = context.jpegRepresentation(of: ci, colorSpace: CGColorSpaceCreateDeviceRGB(), options: options) else {
            return false
        }
        do {
            try data.write(to: url)
            return true
        } catch {
            return false
        }
    }
}

@available(macOS 13.0, *)
final class AudioTap: NSObject, SCStreamOutput {
    let microphone: Bool
    unowned let owner: AudioSink

    init(microphone: Bool, owner: AudioSink) {
        self.microphone = microphone
        self.owner = owner
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        if microphone {
            owner.takeMicrophone(sampleBuffer)
        } else {
            owner.takeSystem(sampleBuffer)
        }
    }
}

@available(macOS 13.0, *)
final class AudioSink: NSObject {
    let stream: SCStream
    let capturesMicrophone: Bool
    private let queue = DispatchQueue(label: "otto.capture.audio")
    private let system: PcmFile
    private let mic: PcmFile?
    private var taps: [AudioTap] = []

    private init(stream: SCStream, system: PcmFile, mic: PcmFile?, capturesMicrophone: Bool) {
        self.stream = stream
        self.system = system
        self.mic = mic
        self.capturesMicrophone = capturesMicrophone
        super.init()
    }

    func takeSystem(_ sampleBuffer: CMSampleBuffer) {
        system.append(sampleBuffer)
    }

    func takeMicrophone(_ sampleBuffer: CMSampleBuffer) {
        mic?.append(sampleBuffer)
    }

    static func start(content: SCShareableContent, outDir: URL, delegate: SCStreamDelegate, onLevel: @escaping (Float) -> Void) async -> AudioSink? {
        guard let display = content.displays.first else { return nil }
        let system = PcmFile(url: outDir.appendingPathComponent("system.m4a"), onLevel: onLevel)
        let mic = PcmFile(url: outDir.appendingPathComponent("mic.m4a"), onLevel: onLevel)
        if let sink = await open(display: display, applications: nil, system: system, mic: mic, delegate: delegate) {
            log("system audio via display")
            return sink
        }
        let apps = content.applications.filter { $0.processID != ProcessInfo.processInfo.processIdentifier }
        guard !apps.isEmpty else {
            log("system audio unavailable and no applications to fall back to")
            return nil
        }
        if let sink = await open(display: display, applications: apps, system: system, mic: mic, delegate: delegate) {
            log("system audio via every running app (\(apps.count))")
            return sink
        }
        log("system audio failed to start")
        return nil
    }

    private static func open(display: SCDisplay, applications: [SCRunningApplication]?, system: PcmFile, mic: PcmFile, delegate: SCStreamDelegate) async -> AudioSink? {
        let size = evenScaled(width: Int(display.width), height: Int(display.height), maxSide: 1280)
        let config = SCStreamConfiguration()
        config.width = size.0
        config.height = size.1
        config.minimumFrameInterval = CMTime(value: 1, timescale: 1)
        config.capturesAudio = true
        config.sampleRate = 48000
        config.channelCount = 2
        config.excludesCurrentProcessAudio = true
        config.queueDepth = 8
        var micOn = false
        if #available(macOS 15.0, *) {
            config.captureMicrophone = true
            micOn = true
        }
        let filter: SCContentFilter
        if let applications {
            filter = SCContentFilter(display: display, including: applications, exceptingWindows: [])
        } else {
            filter = SCContentFilter(display: display, excludingWindows: [])
        }
        let stream = SCStream(filter: filter, configuration: config, delegate: delegate)
        let sink = AudioSink(stream: stream, system: system, mic: micOn ? mic : nil, capturesMicrophone: micOn)
        let audioTap = AudioTap(microphone: false, owner: sink)
        sink.taps.append(audioTap)
        do {
            try stream.addStreamOutput(audioTap, type: .audio, sampleHandlerQueue: sink.queue)
            if #available(macOS 15.0, *), micOn {
                let micTap = AudioTap(microphone: true, owner: sink)
                sink.taps.append(micTap)
                try stream.addStreamOutput(micTap, type: .microphone, sampleHandlerQueue: sink.queue)
            }
            try await stream.startCapture()
            return sink
        } catch {
            log("audio stream failed: \(error.localizedDescription)")
            return nil
        }
    }

    func stop() async {
        try? await stream.stopCapture()
        system.close()
        mic?.close()
    }
}

final class PcmFile {
    private let lock = NSLock()
    private let url: URL
    private let onLevel: ((Float) -> Void)?
    private var aac: AVAudioFile?
    private var converter: AVAudioConverter?
    private var wav: WavWriter?
    private var samples = 0
    private var logged = false

    init(url: URL, onLevel: ((Float) -> Void)? = nil) {
        self.url = url
        self.onLevel = onLevel
    }

    func append(_ sampleBuffer: CMSampleBuffer) {
        guard let buffer = pcmBuffer(from: sampleBuffer) else { return }
        write(buffer)
    }

    private func pcmLevel(_ buffer: AVAudioPCMBuffer) -> Float? {
        let frames = Int(buffer.frameLength)
        guard frames > 0, let channels = buffer.floatChannelData else { return nil }
        let channelCount = Int(buffer.format.channelCount)
        guard channelCount > 0 else { return nil }
        var sum: Float = 0
        for channel in 0..<channelCount {
            let samples = channels[channel]
            for index in 0..<frames {
                let sample = samples[index]
                sum += sample * sample
            }
        }
        return sqrt(sum / Float(frames * channelCount))
    }

    func write(_ buffer: AVAudioPCMBuffer) {
        if let onLevel, let level = pcmLevel(buffer) {
            onLevel(level)
        }
        lock.lock()
        defer { lock.unlock() }
        if aac == nil && wav == nil {
            open(source: buffer.format)
        }
        if let aac, let converter {
            writeAAC(buffer, file: aac, converter: converter)
        } else if let wav {
            writeWav(buffer, wav: wav)
        }
        samples += Int(buffer.frameLength)
    }

    func close() {
        lock.lock()
        wav?.finish()
        wav = nil
        aac = nil
        converter = nil
        let written = samples
        lock.unlock()
        if written == 0 {
            try? FileManager.default.removeItem(at: url)
            try? FileManager.default.removeItem(at: url.deletingPathExtension().appendingPathExtension("wav"))
        }
    }

    private func open(source: AVAudioFormat) {
        let rate = source.sampleRate > 0 ? source.sampleRate : 48000
        let settings: [String: Any] = [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: rate,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: 64000,
        ]
        do {
            let file = try AVAudioFile(forWriting: url, settings: settings)
            guard let conv = AVAudioConverter(from: source, to: file.processingFormat) else {
                throw CaptureError("could not convert \(source) to \(file.processingFormat)")
            }
            aac = file
            converter = conv
        } catch {
            try? FileManager.default.removeItem(at: url)
            let wavURL = url.deletingPathExtension().appendingPathExtension("wav")
            wav = try? WavWriter(url: wavURL, sampleRate: UInt32(rate))
            log("\(url.lastPathComponent) aac failed (\(error)); using \(wavURL.lastPathComponent)")
        }
    }

    private func writeAAC(_ src: AVAudioPCMBuffer, file: AVAudioFile, converter: AVAudioConverter) {
        let ratio = file.processingFormat.sampleRate / max(src.format.sampleRate, 1)
        let capacity = AVAudioFrameCount(Double(src.frameLength) * ratio) + 64
        guard let out = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: max(capacity, 64)) else { return }
        var error: NSError?
        var consumed = false
        let status = converter.convert(to: out, error: &error) { _, outStatus in
            if consumed {
                outStatus.pointee = .noDataNow
                return nil
            }
            consumed = true
            outStatus.pointee = .haveData
            return src
        }
        if status == .error {
            if !logged {
                logged = true
                log("audio convert error: \(error?.localizedDescription ?? "unknown")")
            }
            return
        }
        if out.frameLength > 0 {
            do {
                try file.write(from: out)
            } catch {
                if !logged {
                    logged = true
                    log("audio write error: \(error.localizedDescription)")
                }
            }
        }
    }

    private func writeWav(_ src: AVAudioPCMBuffer, wav: WavWriter) {
        let frames = Int(src.frameLength)
        guard frames > 0, let channels = src.floatChannelData else { return }
        let count = Int(src.format.channelCount)
        guard count > 0 else { return }
        var mono = [Float](repeating: 0, count: frames)
        for i in 0..<frames {
            var sum: Float = 0
            for c in 0..<count { sum += channels[c][i] }
            mono[i] = sum / Float(count)
        }
        mono.withUnsafeBufferPointer { ptr in
            if let base = ptr.baseAddress { wav.append(monoFloat: base, count: frames) }
        }
    }
}

private func pcmBuffer(from sampleBuffer: CMSampleBuffer) -> AVAudioPCMBuffer? {
    guard let desc = CMSampleBufferGetFormatDescription(sampleBuffer) else { return nil }
    let format = AVAudioFormat(cmAudioFormatDescription: desc)
    let frames = AVAudioFrameCount(CMSampleBufferGetNumSamples(sampleBuffer))
    guard frames > 0, let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames) else { return nil }
    buffer.frameLength = frames
    let status = CMSampleBufferCopyPCMDataIntoAudioBufferList(sampleBuffer, at: 0, frameCount: Int32(frames), into: buffer.mutableAudioBufferList)
    return status == noErr ? buffer : nil
}

final class WavWriter {
    private let handle: FileHandle
    private var dataBytes: UInt32 = 0
    private let sampleRate: UInt32

    init(url: URL, sampleRate: UInt32) throws {
        FileManager.default.createFile(atPath: url.path, contents: nil)
        handle = try FileHandle(forWritingTo: url)
        self.sampleRate = sampleRate == 0 ? 48000 : sampleRate
        handle.write(Data(count: 44))
    }

    func append(monoFloat: UnsafePointer<Float>, count: Int) {
        var pcm = Data()
        pcm.reserveCapacity(count * 2)
        for i in 0..<count {
            let clamped = max(-1 as Float, min(1, monoFloat[i]))
            var sample = Int16(clamped * 32767).littleEndian
            withUnsafeBytes(of: &sample) { pcm.append(contentsOf: $0) }
        }
        handle.write(pcm)
        dataBytes += UInt32(pcm.count)
    }

    func finish() {
        handle.seek(toFileOffset: 0)
        handle.write(wavHeader(dataBytes: dataBytes, sampleRate: sampleRate))
        try? handle.close()
    }
}

private func wavHeader(dataBytes: UInt32, sampleRate: UInt32) -> Data {
    var data = Data()
    func ascii(_ s: String) { data.append(contentsOf: s.utf8) }
    func u32(_ v: UInt32) {
        var le = v.littleEndian
        withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
    }
    func u16(_ v: UInt16) {
        var le = v.littleEndian
        withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
    }
    ascii("RIFF")
    u32(36 + dataBytes)
    ascii("WAVE")
    ascii("fmt ")
    u32(16)
    u16(1)
    u16(1)
    u32(sampleRate)
    u32(sampleRate * 2)
    u16(2)
    u16(16)
    ascii("data")
    u32(dataBytes)
    return data
}

final class Mp4Writer {
    private let url: URL
    private var writer: AVAssetWriter?
    private var input: AVAssetWriterInput?
    private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var started = false

    init(url: URL) { self.url = url }

    func append(_ buffer: CVPixelBuffer, at time: CMTime) {
        if writer == nil { open(buffer) }
        guard let writer, let input, let adaptor, input.isReadyForMoreMediaData else { return }
        if !started {
            guard writer.startWriting() else {
                log("mp4 start failed: \(writer.error?.localizedDescription ?? "unknown")")
                return
            }
            writer.startSession(atSourceTime: time)
            started = true
        }
        if !adaptor.append(buffer, withPresentationTime: time) && writer.status == .failed {
            log("mp4 append failed: \(writer.error?.localizedDescription ?? "unknown")")
        }
    }

    func finish() async {
        guard let writer, let input, started else {
            if !started {
                try? FileManager.default.removeItem(at: url)
            }
            return
        }
        input.markAsFinished()
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            writer.finishWriting { cont.resume() }
        }
    }

    private func open(_ buffer: CVPixelBuffer) {
        var width = CVPixelBufferGetWidth(buffer)
        var height = CVPixelBufferGetHeight(buffer)
        if width % 2 != 0 { width -= 1 }
        if height % 2 != 0 { height -= 1 }
        guard width > 0, height > 0 else { return }
        do {
            let asset = try AVAssetWriter(outputURL: url, fileType: .mp4)
            let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
                AVVideoCodecKey: AVVideoCodecType.h264,
                AVVideoWidthKey: width,
                AVVideoHeightKey: height,
                AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 1_500_000],
            ])
            video.expectsMediaDataInRealTime = true
            let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
                kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32BGRA),
                kCVPixelBufferWidthKey as String: width,
                kCVPixelBufferHeightKey as String: height,
            ])
            asset.add(video)
            writer = asset
            input = video
            self.adaptor = adaptor
        } catch {
            log("mp4 open failed: \(error.localizedDescription)")
        }
    }
}

final class MicEngine {
    private let engine = AVAudioEngine()
    private var file: PcmFile?

    func start(directory: URL, onLevel: ((Float) -> Void)? = nil) throws {
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            throw CaptureError("microphone format is unavailable")
        }
        let sink = PcmFile(url: directory.appendingPathComponent("mic.m4a"), onLevel: onLevel)
        file = sink
        input.installTap(onBus: 0, bufferSize: 4096, format: format) { buffer, _ in
            sink.write(buffer)
        }
        engine.prepare()
        try engine.start()
    }

    func stop() {
        engine.inputNode.removeTap(onBus: 0)
        engine.stop()
        file?.close()
        file = nil
    }
}

final class StopWatch {
    private let lock = NSLock()
    private var sources: [DispatchSourceSignal] = []
    private var fired = false
    private var handler: (() -> Void)?

    func arm() {
        for sig in [SIGTERM, SIGINT] {
            signal(sig, SIG_IGN)
            let source = DispatchSource.makeSignalSource(signal: sig, queue: .main)
            source.setEventHandler { [weak self] in self?.fire() }
            source.resume()
            sources.append(source)
        }
    }

    func wait() async {
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            lock.lock()
            if fired {
                lock.unlock()
                cont.resume()
            } else {
                handler = { cont.resume() }
                lock.unlock()
            }
        }
    }

    var isFired: Bool {
        lock.lock()
        defer { lock.unlock() }
        return fired
    }

    func fire() {
        lock.lock()
        if fired {
            lock.unlock()
            return
        }
        fired = true
        let cb = handler
        handler = nil
        lock.unlock()
        cb?()
    }
}

private func evenScaled(width: Int, height: Int, maxSide: Int) -> (Int, Int) {
    let longest = max(width, height)
    var w = width
    var h = height
    if longest > maxSide && longest > 0 {
        let scale = Double(maxSide) / Double(longest)
        w = Int(Double(width) * scale)
        h = Int(Double(height) * scale)
    }
    if w % 2 != 0 { w -= 1 }
    if h % 2 != 0 { h -= 1 }
    return (max(w, 2), max(h, 2))
}

private func hamming(_ a: UInt64, _ b: UInt64) -> Int {
    (a ^ b).nonzeroBitCount
}

private func writeOcr(frames: URL, out: URL) throws {
    let fm = FileManager.default
    let files = ((try? fm.contentsOfDirectory(at: frames, includingPropertiesForKeys: nil)) ?? [])
        .filter { ["jpg", "jpeg", "png"].contains($0.pathExtension.lowercased()) }
        .sorted { $0.lastPathComponent < $1.lastPathComponent }
    var lines = [
        "# Visual cues",
        "",
        "On-screen text from distinct frames. Timestamps are offsets from the start of the capture.",
        "",
    ]
    if files.isEmpty {
        lines.append("No frames were captured.")
        lines.append("")
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    for file in files {
        let name = file.lastPathComponent
        lines.append("## \(formatStamp(timestampMs(name))) display \(displayIndex(name)) `\(name)`")
        lines.append("")
        let text = recognize(file, request: request)
        if text.isEmpty {
            lines.append("(no text recognized)")
        } else {
            for line in text { lines.append("- \(line)") }
        }
        lines.append("")
    }
    try FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
    try lines.joined(separator: "\n").write(to: out, atomically: true, encoding: .utf8)
}

private func recognize(_ url: URL, request: VNRecognizeTextRequest) -> [String] {
    let handler = VNImageRequestHandler(url: url, options: [:])
    do {
        try handler.perform([request])
    } catch {
        return ["(ocr error: \(error.localizedDescription))"]
    }
    let observations = request.results ?? []
    return observations.compactMap { $0.topCandidates(1).first?.string }
}

private func timestampMs(_ name: String) -> Int {
    guard let range = name.range(of: "-t") else { return 0 }
    let digits = name[range.upperBound...].prefix { $0.isNumber }
    return Int(digits) ?? 0
}

private func displayIndex(_ name: String) -> Int {
    guard name.count > 1, name.hasPrefix("d") else { return 0 }
    let digits = name.dropFirst().prefix { $0.isNumber }
    return Int(digits) ?? 0
}

private func formatStamp(_ ms: Int) -> String {
    let total = max(0, ms / 1000)
    let h = total / 3600
    let m = (total % 3600) / 60
    let s = total % 60
    return String(format: "%02d:%02d:%02d", h, m, s)
}
