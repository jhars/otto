import React, { useState, useEffect, useCallback, useRef } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import NodeDetail from './components/NodeDetail';
import ViewSelector from './components/ViewSelector';
import Legend from './components/Legend';
import EnhancedGraphView from './components/EnhancedGraphView';
import './styles.css';

const VIEWS = {
  ENHANCED: 'enhanced',
  // GRAPHQL_ONLY: 'graphql-only',
  // GRAPHQL_MODELS: 'graphql-models',
  // FULL_STACK: 'full-stack',
  ARCHITECTURE: 'architecture-overview',
};

const VIEW_LABELS = {
  [VIEWS.ENHANCED]: 'GraphQL API',
  // [VIEWS.GRAPHQL_ONLY]: 'GraphQL Types',
  // [VIEWS.GRAPHQL_MODELS]: 'GraphQL + Models',
  // [VIEWS.FULL_STACK]: 'Full Stack (DB → Models → GraphQL)',
  [VIEWS.ARCHITECTURE]: 'Architecture Overview',
};

export default function App() {
  const [currentView, setCurrentView] = useState(VIEWS.ENHANCED);
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [selectedNode, setSelectedNode] = useState(null);
  const [highlightNodes, setHighlightNodes] = useState(new Set());
  const [highlightLinks, setHighlightLinks] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const graphRef = useRef();

  // Load graph data based on current view
  useEffect(() => {
    setLoading(true);
    setError(null);
    
    // Enhanced view uses graphql-only data
    const dataFile = currentView === 'enhanced' ? 'graphql-only' : currentView;
    const baseUrl = import.meta.env.BASE_URL;
    
    fetch(`${baseUrl}data/${dataFile}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`Failed to load ${dataFile}.json - Run 'npm run parse' first`);
        return res.json();
      })
      .then(data => {
        // Deep clone to avoid mutating cached data
        setGraphData({
          nodes: data.nodes.map(n => ({ ...n })),
          links: data.links.map(l => ({ ...l })),
        });
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [currentView]);

  // Handle node click
  const handleNodeClick = useCallback(node => {
    setSelectedNode(node);
    
    // Highlight connected nodes and links
    const connectedNodes = new Set();
    const connectedLinks = new Set();
    
    graphData.links.forEach(link => {
      const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
      const targetId = typeof link.target === 'object' ? link.target.id : link.target;
      
      if (sourceId === node.id || targetId === node.id) {
        connectedLinks.add(link);
        connectedNodes.add(sourceId);
        connectedNodes.add(targetId);
      }
    });
    
    setHighlightNodes(connectedNodes);
    setHighlightLinks(connectedLinks);
  }, [graphData]);

  // Handle node hover
  const handleNodeHover = useCallback(node => {
    setHoverNode(node);
  }, []);

  // Clear selection
  const handleBackgroundClick = useCallback(() => {
    setSelectedNode(null);
    setHighlightNodes(new Set());
    setHighlightLinks(new Set());
  }, []);

  // Node painting function
  const paintNode = useCallback((node, ctx, globalScale) => {
    // Guard against undefined positions during initialization
    if (node.x === undefined || node.y === undefined || !isFinite(node.x) || !isFinite(node.y)) {
      return;
    }
    
    const label = node.label;
    const fontSize = Math.max(12 / globalScale, 3);
    const nodeSize = node.size || 8;
    
    // Determine node opacity based on highlighting
    const isHighlighted = highlightNodes.size === 0 || highlightNodes.has(node.id);
    const isHovered = hoverNode?.id === node.id;
    const opacity = isHighlighted ? 1 : 0.15;
    
    // Draw node circle
    ctx.beginPath();
    ctx.arc(node.x, node.y, nodeSize, 0, 2 * Math.PI);
    
    // Apply gradient or solid fill - with safe fallback
    let fillColor;
    try {
      const gradient = ctx.createRadialGradient(
        node.x - nodeSize / 3, node.y - nodeSize / 3, 0,
        node.x, node.y, nodeSize
      );
      gradient.addColorStop(0, lightenColor(node.color || '#FF6B6B', 30));
      gradient.addColorStop(1, node.color || '#FF6B6B');
      fillColor = opacity < 1 ? fadeColor(node.color || '#FF6B6B', opacity) : gradient;
    } catch (e) {
      fillColor = node.color || '#FF6B6B';
    }
    
    ctx.fillStyle = fillColor;
    ctx.fill();
    
    // Draw border for selected/hovered nodes
    if (isHovered || selectedNode?.id === node.id) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 / globalScale;
      ctx.stroke();
    }
    
    // Draw label
    if (globalScale > 0.5 && isHighlighted) {
      ctx.font = `${fontSize}px 'Outfit', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = opacity < 1 ? `rgba(255, 255, 255, ${opacity})` : '#ffffff';
      ctx.fillText(label, node.x, node.y + nodeSize + fontSize);
    }
  }, [highlightNodes, hoverNode, selectedNode]);

  // Link painting function
  const paintLink = useCallback((link, ctx) => {
    const start = link.source;
    const end = link.target;
    
    // Guard against undefined positions
    if (!start || !end || 
        !isFinite(start.x) || !isFinite(start.y) || 
        !isFinite(end.x) || !isFinite(end.y)) {
      return;
    }
    
    const isHighlighted = highlightLinks.has(link);
    const opacity = highlightLinks.size === 0 || isHighlighted ? 0.6 : 0.05;
    
    // Draw curved line
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const curvature = 0.2;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const controlX = midX - dy * curvature;
    const controlY = midY + dx * curvature;
    
    ctx.quadraticCurveTo(controlX, controlY, end.x, end.y);
    ctx.strokeStyle = `rgba(150, 150, 150, ${opacity})`;
    ctx.lineWidth = isHighlighted ? 2 : 1;
    ctx.stroke();
    
    // Draw arrow
    if (isHighlighted) {
      const angle = Math.atan2(end.y - controlY, end.x - controlX);
      const arrowSize = 4;
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - arrowSize * Math.cos(angle - Math.PI / 6),
        end.y - arrowSize * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        end.x - arrowSize * Math.cos(angle + Math.PI / 6),
        end.y - arrowSize * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fillStyle = `rgba(200, 200, 200, ${opacity})`;
      ctx.fill();
    }
  }, [highlightLinks]);

  // Filter nodes by search term
  const filteredData = React.useMemo(() => {
    if (!searchTerm.trim()) return graphData;
    
    const term = searchTerm.toLowerCase();
    const matchingNodeIds = new Set(
      graphData.nodes
        .filter(n => n.label.toLowerCase().includes(term) || n.id.toLowerCase().includes(term))
        .map(n => n.id)
    );
    
    return {
      nodes: graphData.nodes.filter(n => matchingNodeIds.has(n.id)),
      links: graphData.links.filter(l => {
        const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
        const targetId = typeof l.target === 'object' ? l.target.id : l.target;
        return matchingNodeIds.has(sourceId) && matchingNodeIds.has(targetId);
      }),
    };
  }, [graphData, searchTerm]);

  // Zoom to fit on data load
  useEffect(() => {
    if (graphRef.current && filteredData.nodes.length > 0) {
      setTimeout(() => graphRef.current.zoomToFit(400, 50), 500);
    }
  }, [filteredData]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading schema data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <h2>⚠️ Error Loading Data</h2>
        <p>{error}</p>
        <code>node patterns/otto-gmf/tools/schema-visualizer/src/parsers/parseSchema.mjs</code>
      </div>
    );
  }

  // Render Enhanced view
  if (currentView === VIEWS.ENHANCED) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-left">
            <h1>🔮 Schema Visualizer</h1>
            <span className="subtitle">Schema</span>
          </div>
          
          <ViewSelector
            views={VIEW_LABELS}
            currentView={currentView}
            onViewChange={setCurrentView}
          />
        </header>

        <main className="graph-container">
          <EnhancedGraphView
            graphData={graphData}
            loading={loading}
            error={error}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1>🔮 Schema Visualizer</h1>
          <span className="subtitle">Schema</span>
        </div>
        
        <ViewSelector
          views={VIEW_LABELS}
          currentView={currentView}
          onViewChange={setCurrentView}
        />
        
        <div className="header-right">
          <input
            type="text"
            className="search-input"
            placeholder="🔍 Search nodes..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          <div className="stats">
            <span>{filteredData.nodes.length} nodes</span>
            <span>{filteredData.links.length} links</span>
          </div>
        </div>
      </header>

      <main className="graph-container">
        <ForceGraph2D
          ref={graphRef}
          graphData={filteredData}
          nodeRelSize={1}
          nodeCanvasObject={paintNode}
          nodePointerAreaPaint={(node, color, ctx) => {
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.size || 8, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.fill();
          }}
          linkCanvasObject={paintLink}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
          onBackgroundClick={handleBackgroundClick}
          cooldownTicks={100}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.3}
          linkDirectionalArrowLength={3}
          linkDirectionalArrowRelPos={1}
          backgroundColor="rgba(0,0,0,0)"
          enableNodeDrag={true}
          enableZoomPanInteraction={true}
        />
        
        <Legend currentView={currentView} />
        
        {selectedNode && (
          <NodeDetail 
            node={selectedNode} 
            links={graphData.links}
            nodes={graphData.nodes}
            onClose={() => {
              setSelectedNode(null);
              setHighlightNodes(new Set());
              setHighlightLinks(new Set());
            }}
          />
        )}
      </main>
    </div>
  );
}

// Utility functions for color manipulation
function lightenColor(color, percent) {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return '#' + (
    0x1000000 +
    (R < 255 ? (R < 1 ? 0 : R) : 255) * 0x10000 +
    (G < 255 ? (G < 1 ? 0 : G) : 255) * 0x100 +
    (B < 255 ? (B < 1 ? 0 : B) : 255)
  ).toString(16).slice(1);
}

function fadeColor(color, opacity) {
  const num = parseInt(color.replace('#', ''), 16);
  const R = num >> 16;
  const G = num >> 8 & 0x00FF;
  const B = num & 0x0000FF;
  return `rgba(${R}, ${G}, ${B}, ${opacity})`;
}
