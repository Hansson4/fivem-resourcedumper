import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import { extractServerEndpoint, sanitizeFilename, createProgressBar, delay } from './utils.js';
import { parseServerInfo, parseResourceList, parseStreamFiles } from './parsers.js';

export class FiveMDumper {
  constructor(options) {
    this.joinLink = options.joinLink;
    this.outputDir = options.outputDir;
    this.dumpResources = options.dumpResources;
    this.dumpStreams = options.dumpStreams;
    this.verbosity = options.verbosity;
    
    this.serverEndpoint = extractServerEndpoint(this.joinLink);
    this.httpClient = axios.create({
      timeout: 30000,
      headers: {
        'User-Agent': 'FiveM/2944 CFX',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    });
    
    this.resources = new Map();
    this.streamFiles = new Map();
  }

  async getServerInfo() {
    const response = await this.httpClient.get(`http://${this.serverEndpoint}/info.json`);
    return parseServerInfo(response.data);
  }

  async getServerInfoAlternate() {
    const response = await this.httpClient.get(`http://${this.serverEndpoint}/players.json`);
    if (response.data) {
      return { Data: { hostname: 'FiveM Server', clients: response.data.length, sv_maxClients: 32 } };
    }
    throw new Error('No server info available');
  }

  async getServerInfoDynamic() {
    const response = await this.httpClient.get(`http://${this.serverEndpoint}/dynamic.json`);
    return parseServerInfo(response.data);
  }

  async discoverResources() {
    const spinner = ora('Discovering resources...').start();
    
    try {
      // Try multiple resource discovery methods
      const discoveryMethods = [
        () => this.discoverResourcesFromInfo(),
        () => this.discoverResourcesFromPlayers(),
        () => this.discoverResourcesFromDynamic(),
        () => this.bruteForceResources()
      ];

      for (const method of discoveryMethods) {
        try {
          await method();
          if (this.resources.size > 0) {
            spinner.succeed(`Found ${this.resources.size} resources`);
            return;
          }
        } catch (error) {
          if (this.verbosity === 'verbose') {
            console.log(chalk.yellow(`Discovery method failed: ${error.message}`));
          }
        }
      }

      if (this.resources.size === 0) {
        spinner.warn('No resources found with standard methods, trying advanced discovery...');
        await this.advancedResourceDiscovery();
      }

      spinner.succeed(`Discovery complete: ${this.resources.size} resources found`);
      
    } catch (error) {
      spinner.fail(`Resource discovery failed: ${error.message}`);
      throw error;
    }
  }

  async discoverResourcesFromInfo() {
    try {
      const response = await this.httpClient.get(`http://${this.serverEndpoint}/info.json`);
      const resources = parseResourceList(response.data);
      
      for (const resource of resources) {
        this.resources.set(resource.name, resource);
      }
    } catch (error) {
      throw new Error(`Info.json discovery failed: ${error.message}`);
    }
  }

  async discoverResourcesFromPlayers() {
    try {
      const response = await this.httpClient.get(`http://${this.serverEndpoint}/players.json`);
      // Extract resource hints from player data
      if (Array.isArray(response.data)) {
        // Look for resource-related data in player objects
        const resourceHints = new Set();
        
        response.data.forEach(player => {
          if (player.identifiers) {
            player.identifiers.forEach(id => {
              if (id.includes('resource:')) {
                resourceHints.add(id.split('resource:')[1]);
              }
            });
          }
        });

        for (const hint of resourceHints) {
          await this.verifyAndAddResource(hint);
        }
      }
    } catch (error) {
      throw new Error(`Players.json discovery failed: ${error.message}`);
    }
  }

  async discoverResourcesFromDynamic() {
    try {
      const response = await this.httpClient.get(`http://${this.serverEndpoint}/dynamic.json`);
      const resources = parseResourceList(response.data);
      
      for (const resource of resources) {
        this.resources.set(resource.name, resource);
      }
    } catch (error) {
      throw new Error(`Dynamic.json discovery failed: ${error.message}`);
    }
  }

  async bruteForceResources() {
    const commonResources = [
      'spawnmanager', 'sessionmanager', 'basic-gamemode', 'mapmanager',
      'fivem-map-skater', 'fivem-map-hipster', 'hardcap', 'rconlog',
      'scoreboard', 'playernames', 'chat', 'vehicle-color-remap',
      'weapon-damage-modifier', 'loadingscreen', 'mysql-async',
      'essentialmode', 'es_extended', 'esx_menu_default', 'skinchanger',
      'esx_skin', 'esx_identity', 'esx_license', 'esx_addonaccount',
      'esx_addoninventory', 'esx_datastore', 'esx_society', 'instance',
      'cron', 'esx_menu_list', 'esx_menu_dialog'
    ];

    const spinner = ora('Brute forcing common resources...').start();
    let found = 0;

    for (const resourceName of commonResources) {
      try {
        if (await this.verifyAndAddResource(resourceName)) {
          found++;
          if (this.verbosity === 'verbose') {
            spinner.text = `Found resource: ${resourceName} (${found} total)`;
          }
        }
      } catch (error) {
        // Continue with next resource
      }
      await delay(100); // Small delay to avoid rate limiting
    }

    spinner.succeed(`Brute force complete: ${found} resources found`);
  }

  async advancedResourceDiscovery() {
    // Try to discover resources through server endpoints
    const endpoints = [
      '/resources.json',
      '/server.cfg',
      '/cache/files',
      '/cache/resources'
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await this.httpClient.get(`http://${this.serverEndpoint}${endpoint}`);
        await this.parseResourcesFromResponse(response.data, endpoint);
      } catch (error) {
        // Continue with next endpoint
      }
    }
  }

  async parseResourcesFromResponse(data, endpoint) {
    if (typeof data === 'string') {
      // Parse server.cfg or text-based responses
      const lines = data.split('\n');
      for (const line of lines) {
        const resourceMatch = line.match(/start\s+([a-zA-Z0-9_-]+)/);
        if (resourceMatch) {
          await this.verifyAndAddResource(resourceMatch[1]);
        }
      }
    } else if (typeof data === 'object') {
      // Parse JSON responses
      const resources = parseResourceList(data);
      for (const resource of resources) {
        this.resources.set(resource.name, resource);
      }
    }
  }

  async verifyAndAddResource(resourceName) {
    try {
      // Try to verify resource exists by checking its manifest
      const manifestUrls = [
        `http://${this.serverEndpoint}/resources/${resourceName}/__resource.lua`,
        `http://${this.serverEndpoint}/resources/${resourceName}/fxmanifest.lua`,
        `http://${this.serverEndpoint}/cache/files/${resourceName}/__resource.lua`,
        `http://${this.serverEndpoint}/cache/files/${resourceName}/fxmanifest.lua`
      ];

      for (const url of manifestUrls) {
        try {
          const response = await this.httpClient.get(url);
          if (response.data && response.status === 200) {
            const resource = {
              name: resourceName,
              manifestUrl: url,
              manifest: response.data,
              files: await this.extractResourceFiles(response.data, resourceName)
            };
            this.resources.set(resourceName, resource);
            return true;
          }
        } catch (error) {
          // Continue with next URL
        }
      }
      return false;
    } catch (error) {
      return false;
    }
  }

  async extractResourceFiles(manifest, resourceName) {
    const files = [];
    
    // Parse manifest for file references
    const filePatterns = [
      /files\s*{([^}]*)}/g,
      /client_scripts?\s*{([^}]*)}/g,
      /server_scripts?\s*{([^}]*)}/g,
      /shared_scripts?\s*{([^}]*)}/g,
      /ui_page\s*['"`]([^'"`]+)['"`]/g,
      /file\s*['"`]([^'"`]+)['"`]/g
    ];

    for (const pattern of filePatterns) {
      let match;
      while ((match = pattern.exec(manifest)) !== null) {
        const content = match[1];
        if (content) {
          // Extract individual file names
          const fileMatches = content.match(/['"`]([^'"`]+)['"`]/g);
          if (fileMatches) {
            for (const fileMatch of fileMatches) {
              const fileName = fileMatch.replace(/['"`]/g, '');
              files.push({
                name: fileName,
                url: `http://${this.serverEndpoint}/resources/${resourceName}/${fileName}`
              });
            }
          }
        }
      }
    }

    return files;
  }

  async discoverStreamFiles() {
    const spinner = ora('Discovering stream files...').start();
    
    try {
      // Try multiple stream discovery methods
      await this.discoverStreamsFromCache();
      await this.discoverStreamsFromResources();
      await this.discoverCommonStreams();

      spinner.succeed(`Stream discovery complete: ${this.streamFiles.size} files found`);
      
    } catch (error) {
      spinner.fail(`Stream discovery failed: ${error.message}`);
      throw error;
    }
  }

  async discoverStreamsFromCache() {
    const streamPaths = [
      '/cache/files',
      '/stream',
      '/streams',
      '/assets'
    ];

    for (const streamPath of streamPaths) {
      try {
        const response = await this.httpClient.get(`http://${this.serverEndpoint}${streamPath}`);
        await this.parseStreamFiles(response.data, streamPath);
      } catch (error) {
        // Continue with next path
      }
    }
  }

  async discoverStreamsFromResources() {
    // Look for stream files in discovered resources
    for (const [resourceName, resource] of this.resources) {
      if (resource.files) {
        for (const file of resource.files) {
          if (this.isStreamFile(file.name)) {
            this.streamFiles.set(`${resourceName}/${file.name}`, {
              name: file.name,
              resource: resourceName,
              url: file.url,
              type: this.getStreamFileType(file.name)
            });
          }
        }
      }
    }
  }

  async discoverCommonStreams() {
    const commonStreamExtensions = ['.ydr', '.ytd', '.yft', '.ymap', '.ymf', '.ybn', '.ycd', '.ydd'];
    
    // Try to find stream files by common naming patterns
    const streamPatterns = [
      'vehicles',
      'peds',
      'props',
      'weapons',
      'maps',
      'interiors',
      'textures',
      'models'
    ];

    for (const pattern of streamPatterns) {
      for (const ext of commonStreamExtensions) {
        try {
          const url = `http://${this.serverEndpoint}/stream/${pattern}${ext}`;
          const response = await this.httpClient.head(url);
          if (response.status === 200) {
            this.streamFiles.set(`${pattern}${ext}`, {
              name: `${pattern}${ext}`,
              url: url,
              type: this.getStreamFileType(ext)
            });
          }
        } catch (error) {
          // Continue with next pattern
        }
      }
    }
  }

  async parseStreamFiles(data, basePath) {
    if (Array.isArray(data)) {
      for (const item of data) {
        if (this.isStreamFile(item.name || item)) {
          const fileName = item.name || item;
          this.streamFiles.set(fileName, {
            name: fileName,
            url: `http://${this.serverEndpoint}${basePath}/${fileName}`,
            type: this.getStreamFileType(fileName)
          });
        }
      }
    }
  }

  isStreamFile(filename) {
    const streamExtensions = ['.ydr', '.ytd', '.yft', '.ymap', '.ymf', '.ybn', '.ycd', '.ydd', '.awc', '.oac'];
    return streamExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  }

  getStreamFileType(filename) {
    const ext = path.extname(filename).toLowerCase();
    const typeMap = {
      '.ydr': 'drawable',
      '.ytd': 'texture',
      '.yft': 'fragment',
      '.ymap': 'map',
      '.ymf': 'manifest',
      '.ybn': 'bounds',
      '.ycd': 'clip',
      '.ydd': 'drawable_dictionary',
      '.awc': 'audio',
      '.oac': 'audio'
    };
    return typeMap[ext] || 'unknown';
  }

  async startDump() {
    console.log(chalk.blue('\n🔍 Starting discovery phase...'));
    
    if (this.dumpResources) {
      await this.discoverResources();
    }
    
    if (this.dumpStreams) {
      await this.discoverStreamFiles();
    }

    if (this.resources.size === 0 && this.streamFiles.size === 0) {
      console.log(chalk.yellow('⚠️  No resources or stream files found to dump'));
      return;
    }

    console.log(chalk.blue('\n📦 Starting dump phase...'));
    
    await fs.ensureDir(this.outputDir);

    if (this.dumpResources && this.resources.size > 0) {
      await this.dumpResources();
    }

    if (this.dumpStreams && this.streamFiles.size > 0) {
      await this.dumpStreamFiles();
    }

    console.log(chalk.green('\n✅ Dump completed successfully!'));
    console.log(chalk.gray(`Output directory: ${path.resolve(this.outputDir)}`));
  }

  async dumpResources() {
    console.log(chalk.yellow(`\n📁 Dumping ${this.resources.size} resources...`));
    
    const progressBar = createProgressBar(this.resources.size, 'Resources');
    
    for (const [resourceName, resource] of this.resources) {
      try {
        const resourceDir = path.join(this.outputDir, 'resources', sanitizeFilename(resourceName));
        await fs.ensureDir(resourceDir);

        // Save manifest
        if (resource.manifest) {
          const manifestFile = resource.manifestUrl.includes('fxmanifest') ? 'fxmanifest.lua' : '__resource.lua';
          await fs.writeFile(path.join(resourceDir, manifestFile), resource.manifest);
        }

        // Download resource files
        if (resource.files && resource.files.length > 0) {
          for (const file of resource.files) {
            try {
              await this.downloadFile(file.url, path.join(resourceDir, sanitizeFilename(file.name)));
            } catch (error) {
              if (this.verbosity === 'verbose') {
                console.log(chalk.yellow(`⚠️  Failed to download ${file.name}: ${error.message}`));
              }
            }
          }
        }

        progressBar.tick({ resource: resourceName });
      } catch (error) {
        if (this.verbosity === 'verbose') {
          console.log(chalk.red(`❌ Failed to dump resource ${resourceName}: ${error.message}`));
        }
      }
    }
  }

  async dumpStreamFiles() {
    console.log(chalk.yellow(`\n🎮 Dumping ${this.streamFiles.size} stream files...`));
    
    const progressBar = createProgressBar(this.streamFiles.size, 'Stream files');
    
    const streamDir = path.join(this.outputDir, 'stream');
    await fs.ensureDir(streamDir);

    for (const [fileName, streamFile] of this.streamFiles) {
      try {
        const typeDir = path.join(streamDir, streamFile.type || 'unknown');
        await fs.ensureDir(typeDir);

        const filePath = path.join(typeDir, sanitizeFilename(streamFile.name));
        await this.downloadFile(streamFile.url, filePath);

        progressBar.tick({ file: streamFile.name });
      } catch (error) {
        if (this.verbosity === 'verbose') {
          console.log(chalk.yellow(`⚠️  Failed to download stream file ${fileName}: ${error.message}`));
        }
      }
    }
  }

  async downloadFile(url, filePath) {
    const response = await this.httpClient.get(url, {
      responseType: 'stream',
      timeout: 60000
    });

    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
  }
}