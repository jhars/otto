import React from 'react';

export default function ViewSelector({ views, currentView, onViewChange }) {
  return (
    <div className="view-selector">
      {Object.entries(views).map(([key, label]) => (
        <button
          key={key}
          className={`view-button ${currentView === key ? 'active' : ''}`}
          onClick={() => onViewChange(key)}
        >
          {key === 'enhanced' && '📊'}
          {/* {key === 'graphql-only' && '📊'} */}
          {/* {key === 'graphql-models' && '🔗'} */}
          {/* {key === 'full-stack' && '🏗️'} */}
          {key === 'architecture-overview' && '🏛️'}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
