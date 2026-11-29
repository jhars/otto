import React from 'react';

const NODE_TYPE_FILTERS = [
  { key: 'graphqlType', label: 'Types', color: '#FF6B6B' },
  { key: 'graphqlInput', label: 'Inputs', color: '#4ECDC4' },
  { key: 'graphqlEnum', label: 'Enums', color: '#FFE66D' },
  { key: 'graphqlQuery', label: 'Queries', color: '#A8E6CF' },
  { key: 'graphqlMutation', label: 'Mutations', color: '#DDA0DD' },
  { key: 'sequelizeModel', label: 'Models', color: '#7B68EE' },
  { key: 'dbTable', label: 'DB Tables', color: '#45B7D1' },
];

const LAYOUT_MODES = [
  { key: 'force', label: '🌐 Force', description: 'Physics-based layout' },
  { key: 'radial', label: '🎯 Radial', description: 'Center-outward layout' },
  { key: 'cluster', label: '🧩 Cluster', description: 'Group by domain' },
];

const SIZE_MODES = [
  { key: 'default', label: 'Default' },
  { key: 'connections', label: 'By Connections' },
  { key: 'uniform', label: 'Uniform' },
];

export default function Controls({
  visibleTypes,
  onToggleType,
  layoutMode,
  onLayoutChange,
  sizeMode,
  onSizeChange,
  forceSettings,
  onForceSettingsChange,
  use3D,
  onToggle3D,
  currentView,
  onResetView,
}) {
  const [isExpanded, setIsExpanded] = React.useState(true);

  // Filter node types based on current view
  const availableFilters = NODE_TYPE_FILTERS.filter(filter => {
    if (currentView === 'graphql-only') {
      return !['sequelizeModel', 'dbTable'].includes(filter.key);
    }
    if (currentView === 'graphql-models') {
      return filter.key !== 'dbTable';
    }
    return true;
  });

  return (
    <div className={`controls-panel ${isExpanded ? 'expanded' : 'collapsed'}`}>
      <button 
        className="controls-toggle"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {isExpanded ? '◀' : '⚙️'}
      </button>

      {isExpanded && (
        <div className="controls-content">
          <h3>⚙️ Controls</h3>

          {/* 3D Toggle */}
          <div className="control-section">
            <label className="control-label">Dimension</label>
            <div className="toggle-buttons">
              <button 
                className={`toggle-btn ${!use3D ? 'active' : ''}`}
                onClick={() => onToggle3D(false)}
              >
                2D
              </button>
              <button 
                className={`toggle-btn ${use3D ? 'active' : ''}`}
                onClick={() => onToggle3D(true)}
              >
                3D
              </button>
            </div>
          </div>

          {/* Layout Mode */}
          <div className="control-section">
            <label className="control-label">Layout</label>
            <div className="layout-options">
              {LAYOUT_MODES.map(mode => (
                <button
                  key={mode.key}
                  className={`layout-btn ${layoutMode === mode.key ? 'active' : ''}`}
                  onClick={() => onLayoutChange(mode.key)}
                  title={mode.description}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Node Size Mode */}
          <div className="control-section">
            <label className="control-label">Node Size</label>
            <select 
              value={sizeMode} 
              onChange={(e) => onSizeChange(e.target.value)}
              className="control-select"
            >
              {SIZE_MODES.map(mode => (
                <option key={mode.key} value={mode.key}>{mode.label}</option>
              ))}
            </select>
          </div>

          {/* Force Settings */}
          <div className="control-section">
            <label className="control-label">Physics</label>
            
            <div className="slider-group">
              <span>Repulsion</span>
              <input
                type="range"
                min="-500"
                max="-10"
                value={forceSettings.charge}
                onChange={(e) => onForceSettingsChange({ ...forceSettings, charge: parseInt(e.target.value) })}
              />
              <span className="slider-value">{Math.abs(forceSettings.charge)}</span>
            </div>

            <div className="slider-group">
              <span>Link Distance</span>
              <input
                type="range"
                min="10"
                max="200"
                value={forceSettings.linkDistance}
                onChange={(e) => onForceSettingsChange({ ...forceSettings, linkDistance: parseInt(e.target.value) })}
              />
              <span className="slider-value">{forceSettings.linkDistance}</span>
            </div>

            <div className="slider-group">
              <span>Center Gravity</span>
              <input
                type="range"
                min="0"
                max="100"
                value={forceSettings.centerStrength * 100}
                onChange={(e) => onForceSettingsChange({ ...forceSettings, centerStrength: parseInt(e.target.value) / 100 })}
              />
              <span className="slider-value">{Math.round(forceSettings.centerStrength * 100)}%</span>
            </div>
          </div>

          {/* Node Type Filters */}
          <div className="control-section">
            <label className="control-label">Show/Hide</label>
            <div className="filter-toggles">
              {availableFilters.map(filter => (
                <label key={filter.key} className="filter-toggle">
                  <input
                    type="checkbox"
                    checked={visibleTypes.has(filter.key)}
                    onChange={() => onToggleType(filter.key)}
                  />
                  <span 
                    className="filter-color" 
                    style={{ backgroundColor: filter.color }}
                  />
                  <span className="filter-label">{filter.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Reset Button */}
          <div className="control-section">
            <button className="reset-btn" onClick={onResetView}>
              🔄 Reset View
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
