import React from 'react';

const TYPE_LABELS = {
  graphqlType: 'GraphQL Type',
  graphqlInput: 'Input Type',
  graphqlEnum: 'Enum',
  graphqlScalar: 'Scalar',
  graphqlQuery: 'Query',
  graphqlMutation: 'Mutation',
  graphqlSubscription: 'Subscription',
  sequelizeModel: 'Sequelize Model',
  dbTable: 'Database Table',
};

export default function NodeDetail({ node, links, nodes, onClose }) {
  // Find connected nodes
  const connections = React.useMemo(() => {
    const incoming = [];
    const outgoing = [];
    
    links.forEach(link => {
      const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
      const targetId = typeof link.target === 'object' ? link.target.id : link.target;
      
      if (sourceId === node.id) {
        const targetNode = nodes.find(n => n.id === targetId);
        if (targetNode) {
          outgoing.push({
            node: targetNode,
            label: link.label,
            type: link.type,
          });
        }
      }
      
      if (targetId === node.id) {
        const sourceNode = nodes.find(n => n.id === sourceId);
        if (sourceNode) {
          incoming.push({
            node: sourceNode,
            label: link.label,
            type: link.type,
          });
        }
      }
    });
    
    return { incoming, outgoing };
  }, [node, links, nodes]);

  return (
    <div className="node-detail">
      <button className="close-button" onClick={onClose}>×</button>
      
      <div className="node-header">
        <span 
          className="node-color-badge" 
          style={{ backgroundColor: node.color }}
        />
        <div>
          <h2>{node.label}</h2>
          <span className="node-type">{TYPE_LABELS[node.type] || node.type}</span>
        </div>
      </div>

      {node.domain && (
        <div className="detail-section">
          <h3>Domain</h3>
          <p className="domain-badge">{node.domain}</p>
        </div>
      )}

      {node.tableName && (
        <div className="detail-section">
          <h3>Database Table</h3>
          <code>{node.tableName}</code>
        </div>
      )}

      {node.returnType && (
        <div className="detail-section">
          <h3>Returns</h3>
          <code>{node.returnType}</code>
        </div>
      )}

      {node.values && node.values.length > 0 && (
        <div className="detail-section">
          <h3>Enum Values</h3>
          <div className="enum-values">
            {node.values.map((v, i) => (
              <code key={i}>{v}</code>
            ))}
          </div>
        </div>
      )}

      {node.attributes && node.attributes.length > 0 && (
        <div className="detail-section">
          <h3>Attributes</h3>
          <div className="attributes-list">
            {node.attributes.slice(0, 10).map((attr, i) => (
              <div key={i} className="attribute">
                <span className="attr-name">{attr.name}</span>
                <span className="attr-type">{attr.type}</span>
              </div>
            ))}
            {node.attributes.length > 10 && (
              <p className="more-items">+ {node.attributes.length - 10} more</p>
            )}
          </div>
        </div>
      )}

      {connections.incoming.length > 0 && (
        <div className="detail-section">
          <h3>↙️ Incoming ({connections.incoming.length})</h3>
          <div className="connections-list">
            {connections.incoming.slice(0, 5).map((conn, i) => (
              <div key={i} className="connection">
                <span 
                  className="conn-color" 
                  style={{ backgroundColor: conn.node.color }}
                />
                <span className="conn-name">{conn.node.label}</span>
                <span className="conn-label">({conn.label || conn.type})</span>
              </div>
            ))}
            {connections.incoming.length > 5 && (
              <p className="more-items">+ {connections.incoming.length - 5} more</p>
            )}
          </div>
        </div>
      )}

      {connections.outgoing.length > 0 && (
        <div className="detail-section">
          <h3>↗️ Outgoing ({connections.outgoing.length})</h3>
          <div className="connections-list">
            {connections.outgoing.slice(0, 5).map((conn, i) => (
              <div key={i} className="connection">
                <span 
                  className="conn-color" 
                  style={{ backgroundColor: conn.node.color }}
                />
                <span className="conn-name">{conn.node.label}</span>
                <span className="conn-label">({conn.label || conn.type})</span>
              </div>
            ))}
            {connections.outgoing.length > 5 && (
              <p className="more-items">+ {connections.outgoing.length - 5} more</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
