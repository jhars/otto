import React from 'react';

const LEGEND_ITEMS = {
  'enhanced': [
    // Enhanced view has its own built-in legend
  ],
  'graphql-only': [
    { color: '#FF6B6B', label: 'GraphQL Type', shape: 'circle' },
    { color: '#4ECDC4', label: 'Input Type', shape: 'circle' },
    { color: '#FFE66D', label: 'Enum', shape: 'circle' },
    { color: '#95E1D3', label: 'Scalar', shape: 'circle' },
    { color: '#A8E6CF', label: 'Query', shape: 'circle' },
    { color: '#DDA0DD', label: 'Mutation', shape: 'circle' },
  ],
  'graphql-models': [
    { color: '#FF6B6B', label: 'GraphQL Type', shape: 'circle' },
    { color: '#4ECDC4', label: 'Input Type', shape: 'circle' },
    { color: '#FFE66D', label: 'Enum', shape: 'circle' },
    { color: '#7B68EE', label: 'Sequelize Model', shape: 'circle' },
    { color: '#A8E6CF', label: 'Query', shape: 'circle' },
    { color: '#DDA0DD', label: 'Mutation', shape: 'circle' },
  ],
  'full-stack': [
    { color: '#45B7D1', label: 'Database Table', shape: 'circle' },
    { color: '#7B68EE', label: 'Sequelize Model', shape: 'circle' },
    { color: '#FF6B6B', label: 'GraphQL Type', shape: 'circle' },
    { color: '#4ECDC4', label: 'Input Type', shape: 'circle' },
    { color: '#A8E6CF', label: 'Query', shape: 'circle' },
    { color: '#DDA0DD', label: 'Mutation', shape: 'circle' },
  ],
  'architecture-overview': [
    { color: '#38BDF8', label: 'CLIENT', shape: 'circle' },
    { color: '#F87171', label: 'Feature Folders', shape: 'circle' },
    { color: '#F59E0B', label: '_navigation', shape: 'circle' },
    { color: '#8B5CF6', label: '_shared', shape: 'circle' },
    { color: '#4ADE80', label: 'API', shape: 'circle' },
    { color: '#EC4899', label: 'GraphQL Types', shape: 'circle' },
    { color: '#A78BFA', label: 'SERVER', shape: 'circle' },
    { color: '#6366F1', label: 'Domain Dirs', shape: 'circle' },
    { color: '#7B68EE', label: 'models', shape: 'circle' },
    { color: '#0891B2', label: '_helpers', shape: 'circle' },
    { color: '#059669', label: '_services', shape: 'circle' },
  ],
};

export default function Legend({ currentView }) {
  // Enhanced view has its own built-in legend
  if (currentView === 'enhanced') return null;
  
  const items = LEGEND_ITEMS[currentView] || LEGEND_ITEMS['graphql-only'];
  
  return (
    <div className="legend">
      <h3>Legend</h3>
      <div className="legend-items">
        {items.map((item, index) => (
          <div key={index} className="legend-item">
            <span 
              className="legend-color" 
              style={{ backgroundColor: item.color }}
            />
            <span className="legend-label">{item.label}</span>
          </div>
        ))}
      </div>
      <div className="legend-help">
        <p>🖱️ Click node for details</p>
        <p>⚲ Scroll to zoom</p>
        <p>✋ Drag to pan</p>
      </div>
    </div>
  );
}
