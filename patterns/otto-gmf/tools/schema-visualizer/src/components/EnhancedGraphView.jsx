import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import ForceGraph3D from 'react-force-graph-3d';
import NodeDetail from './NodeDetail';

// Domain colors with enhanced gradients
const DOMAIN_COLORS = {
  Commissioner: { primary: '#FF6B6B', secondary: '#FF8E8E', glow: 'rgba(255, 107, 107, 0.5)' },
  Leagues: { primary: '#4ECDC4', secondary: '#7EDDD6', glow: 'rgba(78, 205, 196, 0.5)' },
  LiveDraft: { primary: '#7B68EE', secondary: '#9D8DF0', glow: 'rgba(123, 104, 238, 0.5)' },
  Messages: { primary: '#FFE66D', secondary: '#FFF0A0', glow: 'rgba(255, 230, 109, 0.5)' },
  PlayerStats: { primary: '#45B7D1', secondary: '#70CAE0', glow: 'rgba(69, 183, 209, 0.5)' },
  Roster: { primary: '#F093FB', secondary: '#F5A8FC', glow: 'rgba(240, 147, 251, 0.5)' },
  Season: { primary: '#4FACFE', secondary: '#78C2FF', glow: 'rgba(79, 172, 254, 0.5)' },
  Team: { primary: '#43E97B', secondary: '#6FF09A', glow: 'rgba(67, 233, 123, 0.5)' },
  default: { primary: '#A8E6CF', secondary: '#C5EFE0', glow: 'rgba(168, 230, 207, 0.5)' },
};

// Type-based node shapes/sizes
const TYPE_CONFIG = {
  graphqlType: { baseSize: 14, pulse: true, shape: 'circle' },
  graphqlInput: { baseSize: 10, pulse: false, shape: 'diamond' },
  graphqlEnum: { baseSize: 8, pulse: false, shape: 'hexagon' },
  graphqlQuery: { baseSize: 12, pulse: true, shape: 'circle' },
  graphqlMutation: { baseSize: 12, pulse: true, shape: 'circle' },
  graphqlSubscription: { baseSize: 12, pulse: true, shape: 'circle' },
  default: { baseSize: 10, pulse: false, shape: 'circle' },
};

export default function EnhancedGraphView({ graphData, loading, error }) {
  const [selectedNode, setSelectedNode] = useState(null);
  const [highlightNodes, setHighlightNodes] = useState(new Set());
  const [highlightLinks, setHighlightLinks] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [is3D, setIs3D] = useState(false);
  const [showParticles, setShowParticles] = useState(true);
  const [showGlow, setShowGlow] = useState(true);
  const [filterDomain, setFilterDomain] = useState('all');
  const [animationTime, setAnimationTime] = useState(0);
  const graphRef = useRef();

  // Animation loop for pulsing nodes
  useEffect(() => {
    let animationId;
    const animate = () => {
      setAnimationTime(t => (t + 0.02) % (Math.PI * 2));
      animationId = requestAnimationFrame(animate);
    };
    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, []);

  // Get unique domains
  const domains = useMemo(() => {
    const domainSet = new Set(graphData.nodes.map(n => n.domain).filter(Boolean));
    return ['all', ...Array.from(domainSet).sort()];
  }, [graphData]);

  // Process graph data with enhanced properties
  const enhancedData = useMemo(() => {
    let nodes = graphData.nodes.map(n => {
      const domainColors = DOMAIN_COLORS[n.domain] || DOMAIN_COLORS.default;
      const typeConfig = TYPE_CONFIG[n.type] || TYPE_CONFIG.default;
      return {
        ...n,
        domainColors,
        typeConfig,
        fx: n.fx,
        fy: n.fy,
      };
    });

    // Filter by domain
    if (filterDomain !== 'all') {
      const nodeIds = new Set(nodes.filter(n => n.domain === filterDomain).map(n => n.id));
      nodes = nodes.filter(n => nodeIds.has(n.id));
    }

    // Filter by search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchingIds = new Set(
        nodes
          .filter(n => n.label.toLowerCase().includes(term) || n.id.toLowerCase().includes(term))
          .map(n => n.id)
      );
      nodes = nodes.filter(n => matchingIds.has(n.id));
    }

    const nodeIds = new Set(nodes.map(n => n.id));
    const links = graphData.links
      .filter(l => {
        const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
        const targetId = typeof l.target === 'object' ? l.target.id : l.target;
        return nodeIds.has(sourceId) && nodeIds.has(targetId);
      })
      .map(l => ({ ...l }));

    return { nodes, links };
  }, [graphData, filterDomain, searchTerm]);

  // Apply layout-specific forces
  useEffect(() => {
    if (!graphRef.current) return;
    const fg = graphRef.current;

    // Force layout - default (radial/cluster disabled for now)
    fg.d3Force('charge').strength(-200);
    fg.d3Force('link').distance(60);

    fg.d3ReheatSimulation();
  }, [enhancedData]);

  // Zoom to fit on data change - zoomed out to hide labels initially
  // Labels are hidden when globalScale < 0.4, so we zoom out after fitting
  useEffect(() => {
    if (graphRef.current && enhancedData.nodes.length > 0) {
      setTimeout(() => {
        // First zoom to fit
        graphRef.current.zoomToFit(400, 50);
        // Then zoom out to 25% to ensure labels are hidden (threshold is 0.4)
        // This gives a nice overview without label clutter
        setTimeout(() => {
          if (graphRef.current && typeof graphRef.current.zoom === 'function') {
            graphRef.current.zoom(0.25);
          }
        }, 100);
      }, 500);
    }
  }, [enhancedData]);

  // Handle node click
  const handleNodeClick = useCallback(node => {
    setSelectedNode(node);
    
    const connectedNodes = new Set();
    const connectedLinks = new Set();
    
    enhancedData.links.forEach(link => {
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
  }, [enhancedData]);

  // Handle background click
  const handleBackgroundClick = useCallback(() => {
    setSelectedNode(null);
    setHighlightNodes(new Set());
    setHighlightLinks(new Set());
  }, []);

  // Paint node with enhanced visuals
  const paintNode = useCallback((node, ctx, globalScale) => {
    if (node.x === undefined || node.y === undefined || !isFinite(node.x) || !isFinite(node.y)) {
      return;
    }

    const { domainColors, typeConfig } = node;
    const isHighlighted = highlightNodes.size === 0 || highlightNodes.has(node.id);
    const isHovered = hoverNode?.id === node.id;
    const isSelected = selectedNode?.id === node.id;
    const opacity = isHighlighted ? 1 : 0.15;

    // Calculate pulsing size
    let nodeSize = typeConfig.baseSize;
    if (typeConfig.pulse && isHighlighted) {
      nodeSize += Math.sin(animationTime * 2) * 1.5;
    }
    if (isHovered || isSelected) {
      nodeSize *= 1.3;
    }

    // Draw glow effect
    if (showGlow && isHighlighted && (isHovered || isSelected || typeConfig.pulse)) {
      const glowSize = nodeSize * 2;
      try {
        const glow = ctx.createRadialGradient(node.x, node.y, nodeSize, node.x, node.y, glowSize);
        glow.addColorStop(0, domainColors.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(node.x, node.y, glowSize, 0, 2 * Math.PI);
        ctx.fillStyle = glow;
        ctx.fill();
      } catch (e) {
        // Fallback if gradient fails
      }
    }

    // Draw node based on shape
    ctx.beginPath();
    if (typeConfig.shape === 'diamond') {
      ctx.moveTo(node.x, node.y - nodeSize);
      ctx.lineTo(node.x + nodeSize, node.y);
      ctx.lineTo(node.x, node.y + nodeSize);
      ctx.lineTo(node.x - nodeSize, node.y);
      ctx.closePath();
    } else if (typeConfig.shape === 'hexagon') {
      const sides = 6;
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const x = node.x + nodeSize * Math.cos(angle);
        const y = node.y + nodeSize * Math.sin(angle);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      ctx.arc(node.x, node.y, nodeSize, 0, 2 * Math.PI);
    }

    // Create gradient fill
    try {
      const gradient = ctx.createRadialGradient(
        node.x - nodeSize / 3, node.y - nodeSize / 3, 0,
        node.x, node.y, nodeSize
      );
      gradient.addColorStop(0, domainColors.secondary);
      gradient.addColorStop(1, domainColors.primary);
      ctx.fillStyle = opacity < 1 ? fadeColor(domainColors.primary, opacity) : gradient;
    } catch (e) {
      ctx.fillStyle = fadeColor(domainColors.primary, opacity);
    }
    ctx.fill();

    // Draw border
    if (isHovered || isSelected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 / globalScale;
      ctx.stroke();
    } else if (isHighlighted) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1 / globalScale;
      ctx.stroke();
    }

    // Draw label
    const fontSize = Math.max(12 / globalScale, 4);
    if (globalScale > 0.4 && isHighlighted) {
      const fontWeight = isSelected ? 'bold ' : '';
      ctx.font = `${fontWeight}${fontSize}px 'Outfit', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Text shadow for better readability
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(node.label, node.x + 1, node.y + nodeSize + fontSize + 1);
      
      ctx.fillStyle = opacity < 1 ? `rgba(255, 255, 255, ${opacity})` : '#ffffff';
      ctx.fillText(node.label, node.x, node.y + nodeSize + fontSize);
    }
  }, [highlightNodes, hoverNode, selectedNode, animationTime, showGlow]);

  // Paint link with enhanced visuals
  const paintLink = useCallback((link, ctx) => {
    const start = link.source;
    const end = link.target;
    
    if (!start || !end || !isFinite(start.x) || !isFinite(start.y) || !isFinite(end.x) || !isFinite(end.y)) {
      return;
    }

    const isHighlighted = highlightLinks.has(link);
    const opacity = highlightLinks.size === 0 || isHighlighted ? 0.6 : 0.05;

    // Draw curved line with gradient
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);

    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const curvature = 0.25;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const controlX = midX - dy * curvature;
    const controlY = midY + dx * curvature;

    ctx.quadraticCurveTo(controlX, controlY, end.x, end.y);

    // Create gradient along link
    if (isHighlighted && start.domainColors && end.domainColors) {
      try {
        const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        gradient.addColorStop(0, fadeColor(start.domainColors.primary, opacity));
        gradient.addColorStop(1, fadeColor(end.domainColors.primary, opacity));
        ctx.strokeStyle = gradient;
      } catch (e) {
        ctx.strokeStyle = `rgba(150, 150, 150, ${opacity})`;
      }
    } else {
      ctx.strokeStyle = `rgba(150, 150, 150, ${opacity})`;
    }

    ctx.lineWidth = isHighlighted ? 2.5 : 1;
    ctx.stroke();

    // Draw arrow
    if (isHighlighted) {
      const angle = Math.atan2(end.y - controlY, end.x - controlX);
      const arrowSize = 6;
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
      ctx.fillStyle = end.domainColors ? end.domainColors.primary : '#ffffff';
      ctx.fill();
    }
  }, [highlightLinks]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading enhanced visualization...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <h2>⚠️ Error Loading Data</h2>
        <p>{error}</p>
      </div>
    );
  }

  const GraphComponent = is3D ? ForceGraph3D : ForceGraph2D;

  return (
    <div className="enhanced-graph-view">
      {/* Enhanced Controls Panel */}
      <div className="enhanced-controls">
        <div className="control-group">
          <label>View</label>
          <div className="button-group">
            <button
              className={`control-btn ${!is3D ? 'active' : ''}`}
              onClick={() => setIs3D(false)}
            >
              2D
            </button>
            <button
              className={`control-btn ${is3D ? 'active' : ''}`}
              onClick={() => setIs3D(true)}
            >
              3D
            </button>
          </div>
        </div>

        <div className="control-group">
          <label>Effects</label>
          <div className="button-group">
            <button
              className={`control-btn ${showParticles ? 'active' : ''}`}
              onClick={() => setShowParticles(!showParticles)}
              title="Particle effects on links"
            >
              ✨ Particles
            </button>
            <button
              className={`control-btn ${showGlow ? 'active' : ''}`}
              onClick={() => setShowGlow(!showGlow)}
              title="Glow effects on nodes"
            >
              💫 Glow
            </button>
          </div>
        </div>

        <div className="control-group">
          <label>Filter Domain</label>
          <select
            className="domain-select"
            value={filterDomain}
            onChange={e => setFilterDomain(e.target.value)}
          >
            {domains.map(d => (
              <option key={d} value={d}>
                {d === 'all' ? '🌐 All Domains' : `📁 ${d}`}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label>Search</label>
          <input
            type="text"
            className="enhanced-search"
            placeholder="🔍 Find types..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="control-stats">
          <span className="stat-badge">{enhancedData.nodes.length} types</span>
          <span className="stat-badge">{enhancedData.links.length} relations</span>
        </div>
      </div>

      {/* Graph Container */}
      <div className="enhanced-graph-container">
        <GraphComponent
          ref={graphRef}
          graphData={enhancedData}
          nodeRelSize={1}
          {...(!is3D && {
            nodeCanvasObject: paintNode,
            linkCanvasObject: paintLink,
            nodePointerAreaPaint: (node, color, ctx) => {
              const size = (node.typeConfig?.baseSize || 10) * 1.5;
              ctx.beginPath();
              ctx.arc(node.x, node.y, size, 0, 2 * Math.PI);
              ctx.fillStyle = color;
              ctx.fill();
            },
          })}
          {...(is3D && {
            nodeColor: node => node.domainColors?.primary || '#FF6B6B',
            nodeOpacity: node => highlightNodes.size === 0 || highlightNodes.has(node.id) ? 0.9 : 0.2,
            linkColor: () => 'rgba(150,150,150,0.4)',
            linkOpacity: 0.5,
            nodeVal: node => (node.typeConfig?.baseSize || 10) / 3,
          })}
          onNodeClick={handleNodeClick}
          onNodeHover={node => setHoverNode(node)}
          onBackgroundClick={handleBackgroundClick}
          cooldownTicks={100}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.25}
          linkDirectionalArrowLength={is3D ? 5 : 0}
          linkDirectionalArrowRelPos={1}
          linkDirectionalParticles={showParticles ? 2 : 0}
          linkDirectionalParticleSpeed={0.005}
          linkDirectionalParticleWidth={2}
          linkDirectionalParticleColor={link => 
            link.source?.domainColors?.primary || '#4ECDC4'
          }
          backgroundColor="rgba(0,0,0,0)"
          enableNodeDrag={true}
          enableZoomPanInteraction={true}
        />
      </div>

      {/* Domain Legend */}
      <div className="enhanced-legend">
        <h3>🎨 Domains</h3>
        <div className="domain-legend-items">
          {Object.entries(DOMAIN_COLORS)
            .filter(([key]) => key !== 'default' && domains.includes(key))
            .map(([domain, colors]) => (
              <div
                key={domain}
                className={`domain-legend-item ${filterDomain === domain ? 'active' : ''}`}
                onClick={() => setFilterDomain(filterDomain === domain ? 'all' : domain)}
              >
                <span className="domain-dot" style={{ backgroundColor: colors.primary }} />
                <span>{domain}</span>
              </div>
            ))}
        </div>
        <div className="shape-legend">
          <h4>Shapes</h4>
          <div className="shape-item">● Type</div>
          <div className="shape-item">◆ Input</div>
          <div className="shape-item">⬡ Enum</div>
        </div>
      </div>

      {/* Node Detail Panel */}
      {selectedNode && (
        <NodeDetail
          node={selectedNode}
          links={enhancedData.links}
          nodes={enhancedData.nodes}
          onClose={() => {
            setSelectedNode(null);
            setHighlightNodes(new Set());
            setHighlightLinks(new Set());
          }}
        />
      )}
    </div>
  );
}

// Utility function
function fadeColor(color, opacity) {
  if (!color) return `rgba(150, 150, 150, ${opacity})`;
  const num = parseInt(color.replace('#', ''), 16);
  const R = num >> 16;
  const G = (num >> 8) & 0x00ff;
  const B = num & 0x0000ff;
  return `rgba(${R}, ${G}, ${B}, ${opacity})`;
}
