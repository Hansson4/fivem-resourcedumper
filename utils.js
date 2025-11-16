import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import ProgressBar from 'progress';

export function validateJoinLink(joinLink) {
  if (!joinLink || typeof joinLink !== 'string') {
    return false;
  }
  
  const trimmed = joinLink.trim();
  
  // Support multiple FiveM join link formats
  const patterns = [
    /^fivem:\/\/connect\/([^\/\s]+)(:\d+)?/,
    /^https?:\/\/cfx\.re\/join\/[a-zA-Z0-9]+/,
    /^[a-zA-Z0-9.-]+:\d+$/,
    /^connect\s+([a-zA-Z0-9.-]+)(:\d+)?$/
  ];
  
  return patterns.some(pattern => pattern.test(trimmed));
}

export function extractServerInfo(joinLink) {
  const trimmed = joinLink.trim();
  
  // FiveM protocol link
  const fivemMatch = trimmed.match(/^fivem:\/\/connect\/([^\/\s]+)(:\d+)?/);
  if (fivemMatch) {
    return {
      host: fivemMatch[1],
      port: fivemMatch[2] ? parseInt(fivemMatch[2].substring(1)) : 30120
    };
  }
  
  // CFX.re link - we'll need to resolve this
  const cfxMatch = trimmed.match(/^https?:\/\/cfx\.re\/join\/([a-zA-Z0-9]+)/);
  if (cfxMatch) {
    return {
      cfxCode: cfxMatch[1],
      needsResolve: true
    };
  }
  
  // Direct IP:Port
  const ipMatch = trimmed.match(/^([a-zA-Z0-9.-]+):(\d+)$/);
  if (ipMatch) {
    return {
      host: ipMatch[1],
      port: parseInt(ipMatch[2])
    };
  }
  
  // Connect command format
  const connectMatch = trimmed.match(/^connect\s+([a-zA-Z0-9.-]+)(:\d+)?$/);
  if (connectMatch) {
    return {
      host: connectMatch[1],
      port: connectMatch[2] ? parseInt(connectMatch[2].substring(1)) : 30120
    };
  }
  
  return null;
}

export function sanitizeFilename(filename) {
  if (!filename || typeof filename !== 'string') {
    return 'unknown';
  }
  
  return filename
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .toLowerCase()
    .substring(0, 100); // Limit length
}

export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  if (!bytes || isNaN(bytes)) return 'Unknown size';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function ensureDirectoryExists(dirPath) {
  try {
    fs.ensureDirSync(dirPath);
    return true;
  } catch (error) {
    console.error(chalk.red(`Failed to create directory ${dirPath}: ${error.message}`));
    return false;
  }
}

export function createProgressBar(label, total, options = {}) {
  const defaultOptions = {
    complete: '█',
    incomplete: '░',
    width: 40,
    total: total,
    clear: false,
    renderThrottle: 100
  };
  
  const barOptions = { ...defaultOptions, ...options };
  const format = `${label} [:bar] :percent :current/:total (:etas remaining)`;
  
  return new ProgressBar(format, barOptions);
}

export function writeJsonFile(filePath, data, options = {}) {
  try {
    const jsonData = JSON.stringify(data, null, options.indent || 2);
    fs.writeFileSync(filePath, jsonData, 'utf8');
    return true;
  } catch (error) {
    console.error(chalk.red(`Failed to write JSON file ${filePath}: ${error.message}`));
    return false;
  }
}

export function readJsonFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }
    
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    console.warn(chalk.yellow(`Warning: Failed to read JSON file ${filePath}: ${error.message}`));
    return null;
  }
}

export function getCurrentTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function retryOperation(operation, maxRetries = 3, delay = 1000) {
  return new Promise(async (resolve, reject) => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const result = await operation();
        resolve(result);
        return;
      } catch (error) {
        if (i === maxRetries - 1) {
          reject(error);
        } else {
          console.warn(chalk.yellow(`Retry ${i + 1}/${maxRetries} failed: ${error.message}`));
          await sleep(delay);
        }
      }
    }
  });
}