import * as Figma from 'figma-api';

/**
 * Figma API client wrapper
 */
export class FigmaClient {
  constructor(apiToken) {
    if (!apiToken) {
      throw new Error('Figma API token is required');
    }
    this.client = new Figma.Api({ personalAccessToken: apiToken });
  }

  /**
   * Parse Figma URL to extract file key and node ID
   * @param {string} url - Figma URL
   * @returns {Object} File key and node ID
   */
  parseUrl(url) {
    // Format: https://www.figma.com/file/:key/:title?node-id=:id
    // Or: https://www.figma.com/design/:key/:title?node-id=:id
    const fileMatch = url.match(/figma\.com\/(file|design)\/([^/]+)/);
    const nodeMatch = url.match(/node-id=([^&]+)/);

    if (!fileMatch) {
      throw new Error('Invalid Figma URL');
    }

    return {
      fileKey: fileMatch[2],
      nodeId: nodeMatch ? decodeURIComponent(nodeMatch[1]) : null
    };
  }

  /**
   * Fetch file data from Figma
   * @param {string} fileKey - Figma file key
   * @returns {Promise<Object>} File data
   */
  async getFile(fileKey) {
    try {
      const file = await this.client.getFile(fileKey);
      return file;
    } catch (error) {
      throw new Error(`Failed to fetch Figma file: ${error.message}`);
    }
  }

  /**
   * Fetch specific node from Figma
   * @param {string} fileKey - Figma file key
   * @param {string} nodeId - Node ID
   * @returns {Promise<Object>} Node data
   */
  async getNode(fileKey, nodeId) {
    try {
      const response = await this.client.getFileNodes(fileKey, [nodeId]);
      return response.nodes[nodeId];
    } catch (error) {
      throw new Error(`Failed to fetch Figma node: ${error.message}`);
    }
  }

  /**
   * Get image URLs for nodes
   * @param {string} fileKey - Figma file key
   * @param {Array<string>} nodeIds - Array of node IDs
   * @returns {Promise<Object>} Image URLs
   */
  async getImages(fileKey, nodeIds) {
    try {
      const response = await this.client.getImage(fileKey, {
        ids: nodeIds,
        format: 'png',
        scale: 2
      });
      return response.images;
    } catch (error) {
      throw new Error(`Failed to fetch Figma images: ${error.message}`);
    }
  }

  /**
   * Create nodes in Figma file
   * @param {string} fileKey - Figma file key
   * @param {string} pageId - Page ID to create nodes in
   * @param {Array<Object>} nodes - Array of node definitions
   * @returns {Promise<Array>} Created node IDs
   */
  async createNodes(fileKey, pageId, nodes) {
    try {
      // Note: Figma API doesn't have a direct "create nodes" endpoint
      // This is a placeholder for the actual implementation
      // In practice, you'd use postComment or other write endpoints
      // Or use Figma Plugins API for more direct manipulation
      
      console.warn('Note: Figma API has limited write capabilities.');
      console.warn('Consider using Figma Plugin API for full node creation.');
      
      // For now, return mock data
      // In production, you'd implement using available Figma write endpoints
      // or guide users to use the Figma Plugin approach
      
      return nodes.map((node, index) => ({
        id: `mock-node-${index}`,
        name: node.name,
        type: node.type,
      }));
    } catch (error) {
      throw new Error(`Failed to create Figma nodes: ${error.message}`);
    }
  }

  /**
   * Post a comment with node structure (workaround for node creation)
   * @param {string} fileKey - Figma file key
   * @param {string} nodeId - Node ID to comment on
   * @param {Object} data - Data to post
   * @returns {Promise<Object>} Comment response
   */
  async postComment(fileKey, nodeId, data) {
    try {
      const message = JSON.stringify(data, null, 2);
      const response = await this.client.postComment(fileKey, {
        message,
        client_meta: {
          node_id: nodeId,
        },
      });
      return response;
    } catch (error) {
      throw new Error(`Failed to post comment: ${error.message}`);
    }
  }
}







