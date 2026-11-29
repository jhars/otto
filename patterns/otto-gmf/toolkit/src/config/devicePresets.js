/**
 * Standard mobile device presets for realistic Figma exports
 * 
 * Use these instead of arbitrary dimensions to ensure exports
 * match actual mobile device sizes.
 */

export const DEVICE_PRESETS = {
  // iPhone models
  'iphone-se': {
    name: 'iPhone SE/6/7/8',
    width: 375,
    height: 667,
    safeAreaTop: 20,
    safeAreaBottom: 0,
    pixelRatio: 2,
  },
  
  'iphone-12': {
    name: 'iPhone X/11/12/13/14',
    width: 375,
    height: 812,
    safeAreaTop: 60,  // Status bar + notch
    safeAreaBottom: 34, // Home indicator
    pixelRatio: 3,
  },
  
  'iphone-12-pro-max': {
    name: 'iPhone 12/13/14 Pro Max',
    width: 428,
    height: 926,
    safeAreaTop: 60,
    safeAreaBottom: 34,
    pixelRatio: 3,
  },
  
  'iphone-plus': {
    name: 'iPhone 6/7/8 Plus',
    width: 414,
    height: 736,
    safeAreaTop: 20,
    safeAreaBottom: 0,
    pixelRatio: 3,
  },
  
  // Android models
  'android-standard': {
    name: 'Android Standard',
    width: 360,
    height: 640,
    safeAreaTop: 24,
    safeAreaBottom: 0,
    pixelRatio: 2,
  },
  
  'android-large': {
    name: 'Android Large (Pixel, Samsung)',
    width: 412,
    height: 915,
    safeAreaTop: 24,
    safeAreaBottom: 0,
    pixelRatio: 3,
  },
  
  // iPad
  'ipad': {
    name: 'iPad 10.2"',
    width: 810,
    height: 1080,
    safeAreaTop: 20,
    safeAreaBottom: 0,
    pixelRatio: 2,
  },
  
  'ipad-pro': {
    name: 'iPad Pro 11"',
    width: 834,
    height: 1194,
    safeAreaTop: 24,
    safeAreaBottom: 20,
    pixelRatio: 2,
  },
};

/**
 * Get device preset by name
 * @param {string} deviceName - Device preset name
 * @returns {Object} Device configuration
 */
export function getDevicePreset(deviceName = 'iphone-12') {
  const preset = DEVICE_PRESETS[deviceName];
  
  if (!preset) {
    console.warn(`Unknown device preset: ${deviceName}, using iphone-12 as default`);
    return DEVICE_PRESETS['iphone-12'];
  }
  
  return preset;
}

/**
 * List all available device presets
 * @returns {Array} Array of device names and info
 */
export function listDevicePresets() {
  return Object.entries(DEVICE_PRESETS).map(([key, config]) => ({
    id: key,
    name: config.name,
    width: config.width,
    height: config.height,
    aspectRatio: `${config.width}:${config.height}`,
  }));
}

/**
 * Get safe content area for a device
 * @param {string} deviceName - Device preset name
 * @returns {Object} Content area dimensions
 */
export function getSafeContentArea(deviceName = 'iphone-12') {
  const device = getDevicePreset(deviceName);
  
  return {
    width: device.width,
    height: device.height - device.safeAreaTop - device.safeAreaBottom,
    top: device.safeAreaTop,
    bottom: device.safeAreaBottom,
  };
}

/**
 * Default device for mobile exports
 */
export const DEFAULT_MOBILE_DEVICE = 'iphone-12';

/**
 * Common device categories
 */
export const DEVICE_CATEGORIES = {
  mobile: ['iphone-se', 'iphone-12', 'iphone-12-pro-max', 'android-standard', 'android-large'],
  tablet: ['ipad', 'ipad-pro'],
  all: Object.keys(DEVICE_PRESETS),
};

