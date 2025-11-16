export function parseServerInfo(data) {
  try {
    // Handle different server info formats
    if (data.Data) {
      return data;
    }
    
    if (data.info) {
      return { Data: data.info };
    }
    
    if (data.hostname || data.sv_hostname) {
      return {
        Data: {
          hostname: data.hostname || data.sv_hostname,
          clients: data.clients || data.playerCount || 0,
          sv_maxClients: data.sv_maxClients || data.maxPlayers || 32
        }
      };
    }
    
    // Fallback for minimal data
    return {
      Data: {
        hostname: 'FiveM Server',
        clients: 0,
        sv_maxClients: 32
      }
    };
  } catch (error) {
    throw new Error(`Failed to parse server info: ${error.message}`);
  }
}

export function parseResourceList(data) {
  const resources = [];
  
  try {
    // Parse resources from various data structures
    if (data.resources && Array.isArray(data.resources)) {
      for (const resource of data.resources) {
        resources.push(parseResourceInfo(resource));
      }
    }
    
    if (data.Data && data.Data.resources) {
      for (const resource of data.Data.resources) {
        resources.push(parseResourceInfo(resource));
      }
    }
    
    // Look for resource information in other fields
    if (data.vars) {
      Object.keys(data.vars).forEach(key => {
        if (key.startsWith('resource_') || key.includes('start_')) {
          const resourceName = key.replace('resource_', '').replace('start_', '');
          resources.push({
            name: resourceName,
            status: data.vars[key]
          });
        }
      });
    }
    
    return resources;
  } catch (error) {
    console.warn(`Warning: Failed to parse resource list: ${error.message}`);
    return [];
  }
}

function parseResourceInfo(resource) {
  if (typeof resource === 'string') {
    return { name: resource, status: 'unknown' };
  }
  
  return {
    name: resource.name || resource.resource || 'unknown',
    status: resource.status || resource.state || 'unknown',
    version: resource.version || null,
    author: resource.author || null,
    description: resource.description || null
  };
}

export function parseStreamFiles(data) {
  const streamFiles = [];
  
  try {
    if (Array.isArray(data)) {
      for (const item of data) {
        if (typeof item === 'string' && isStreamFile(item)) {
          streamFiles.push({
            name: item,
            type: getStreamFileType(item)
          });
        } else if (item.name && isStreamFile(item.name)) {
          streamFiles.push({
            name: item.name,
            type: getStreamFileType(item.name),
            size: item.size || null,
            hash: item.hash || null
          });
        }
      }
    }
    
    if (data.files && Array.isArray(data.files)) {
      for (const file of data.files) {
        if (isStreamFile(file.name || file)) {
          streamFiles.push({
            name: file.name || file,
            type: getStreamFileType(file.name || file),
            size: file.size || null,
            hash: file.hash || null
          });
        }
      }
    }
    
    return streamFiles;
  } catch (error) {
    console.warn(`Warning: Failed to parse stream files: ${error.message}`);
    return [];
  }
}

function isStreamFile(filename) {
  const streamExtensions = [
    '.ydr', '.ytd', '.yft', '.ymap', '.ymf', '.ybn', '.ycd', '.ydd',
    '.awc', '.oac', '.rel', '.rpf'
  ];
  return streamExtensions.some(ext => filename.toLowerCase().endsWith(ext));
}

function getStreamFileType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const typeMap = {
    'ydr': 'drawable',
    'ytd': 'texture',
    'yft': 'fragment',
    'ymap': 'map',
    'ymf': 'manifest',
    'ybn': 'bounds',
    'ycd': 'clip',
    'ydd': 'drawable_dictionary',
    'awc': 'audio',
    'oac': 'audio',
    'rel': 'script',
    'rpf': 'archive'
  };
  return typeMap[ext] || 'unknown';
}

export function extractResourcesFromServerCfg(configContent) {
  const resources = [];
  const lines = configContent.split('\n');
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    
    // Match various start patterns
    const startPatterns = [
      /^start\s+([a-zA-Z0-9_-]+)/,
      /^ensure\s+([a-zA-Z0-9_-]+)/,
      /^restart\s+([a-zA-Z0-9_-]+)/
    ];
    
    for (const pattern of startPatterns) {
      const match = trimmedLine.match(pattern);
      if (match) {
        resources.push({
          name: match[1],
          status: 'started',
          source: 'server.cfg'
        });
        break;
      }
    }
  }
  
  return resources;
}