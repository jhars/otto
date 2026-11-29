import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { TerminalStatus, TerminalEnv } from './types';

interface TerminalToolbarProps {
  status: TerminalStatus;
  env: TerminalEnv;
  onEnvChange: (env: TerminalEnv) => void;
  onRun?: () => void;
  onKill?: () => void;
  onClear?: () => void;
  runDisabled?: boolean;
  runLabel?: string;
  availableEnvs?: TerminalEnv[];
}

const STATUS_COLORS: Record<TerminalStatus, { bg: string; text: string; label: string }> = {
  disconnected: { bg: '#991b1b', text: '#fca5a5', label: 'Disconnected' },
  connecting: { bg: '#92400e', text: '#fbbf24', label: 'Connecting...' },
  connected: { bg: '#166534', text: '#4ade80', label: 'Connected' },
  running: { bg: '#92400e', text: '#fbbf24', label: 'Running...' },
  error: { bg: '#991b1b', text: '#fca5a5', label: 'Error' },
};

export function TerminalToolbar({
  status,
  env,
  onEnvChange,
  onRun,
  onKill,
  onClear,
  runDisabled,
  runLabel = 'Run',
  availableEnvs = ['local', 'staging'],
}: TerminalToolbarProps) {
  const statusConfig = STATUS_COLORS[status];
  const isRunning = status === 'running';
  const canRun = status === 'connected' && !runDisabled;

  return (
    <View style={styles.toolbar}>
      <View style={styles.left}>
        <View style={[styles.statusDot, { backgroundColor: statusConfig.bg }]}>
          <Text style={[styles.statusText, { color: statusConfig.text }]}>
            {statusConfig.label}
          </Text>
        </View>

        <View style={styles.envPicker}>
          {availableEnvs.map((e) => (
            <TouchableOpacity
              key={e}
              style={[styles.envButton, env === e && styles.envButtonActive]}
              onPress={() => onEnvChange(e)}
              disabled={isRunning}
            >
              <Text style={[styles.envButtonText, env === e && styles.envButtonTextActive]}>
                {e.charAt(0).toUpperCase() + e.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.right}>
        {onClear && (
          <TouchableOpacity style={styles.ghostButton} onPress={onClear} disabled={isRunning}>
            <Text style={[styles.ghostButtonText, isRunning && styles.buttonDisabled]}>Clear</Text>
          </TouchableOpacity>
        )}

        {isRunning && onKill ? (
          <TouchableOpacity style={[styles.actionButton, styles.killButton]} onPress={onKill}>
            <Text style={styles.actionButtonText}>Stop</Text>
          </TouchableOpacity>
        ) : (
          onRun && (
            <TouchableOpacity
              style={[styles.actionButton, styles.runButton, !canRun && styles.buttonContainerDisabled]}
              onPress={onRun}
              disabled={!canRun}
            >
              <Text style={styles.actionButtonText}>{runLabel}</Text>
            </TouchableOpacity>
          )
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#161b22',
    borderWidth: 1,
    borderColor: '#30363d',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomWidth: 0,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  envPicker: {
    flexDirection: 'row',
    gap: 4,
  },
  envButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: '#21262d',
    borderWidth: 1,
    borderColor: '#30363d',
  },
  envButtonActive: {
    backgroundColor: '#1f6feb',
    borderColor: '#1f6feb',
  },
  envButtonText: {
    color: '#8b949e',
    fontSize: 12,
    fontWeight: '500',
  },
  envButtonTextActive: {
    color: '#ffffff',
  },
  ghostButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ghostButtonText: {
    color: '#8b949e',
    fontSize: 12,
    fontWeight: '500',
  },
  actionButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 4,
  },
  runButton: {
    backgroundColor: '#238636',
  },
  killButton: {
    backgroundColor: '#da3633',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonContainerDisabled: {
    opacity: 0.4,
  },
});
