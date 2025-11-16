import inquirer from 'inquirer';
import chalk from 'chalk';
import { FiveMDumper } from './dumper.js';
import { validateJoinLink, extractServerEndpoint } from './utils.js';

async function main() {
  console.log(chalk.blue.bold('\n🚀 FiveM Resource & Stream Dumper v2.0'));
  console.log(chalk.gray('Enhanced version with better resource detection\n'));

  try {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'joinLink',
        message: 'Enter FiveM join link (fivem://connect/...):',
        validate: (input) => {
          if (!input.trim()) return 'Please enter a join link';
          if (!validateJoinLink(input)) return 'Please enter a valid FiveM join link';
          return true;
        }
      },
      {
        type: 'input',
        name: 'outputDir',
        message: 'Output directory:',
        default: './dumps'
      },
      {
        type: 'confirm',
        name: 'dumpResources',
        message: 'Dump resources?',
        default: true
      },
      {
        type: 'confirm',
        name: 'dumpStreams',
        message: 'Dump stream files?',
        default: true
      },
      {
        type: 'list',
        name: 'verbosity',
        message: 'Verbosity level:',
        choices: ['minimal', 'normal', 'verbose'],
        default: 'normal'
      }
    ]);

    const dumper = new FiveMDumper({
      joinLink: answers.joinLink,
      outputDir: answers.outputDir,
      dumpResources: answers.dumpResources,
      dumpStreams: answers.dumpStreams,
      verbosity: answers.verbosity
    });

    console.log(chalk.yellow('\n📡 Connecting to server...'));
    
    const serverEndpoint = extractServerEndpoint(answers.joinLink);
    console.log(chalk.gray(`Endpoint: ${serverEndpoint}`));

    // Test multiple connection methods
    let serverData = null;
    const connectionMethods = [
      () => dumper.getServerInfo(),
      () => dumper.getServerInfoAlternate(),
      () => dumper.getServerInfoDynamic()
    ];

    for (let i = 0; i < connectionMethods.length; i++) {
      try {
        console.log(chalk.gray(`Trying connection method ${i + 1}...`));
        serverData = await connectionMethods[i]();
        if (serverData) {
          console.log(chalk.green('✅ Server connection established!'));
          break;
        }
      } catch (error) {
        console.log(chalk.yellow(`⚠️  Method ${i + 1} failed: ${error.message}`));
      }
    }

    if (!serverData) {
      throw new Error('Unable to connect to server with any method');
    }

    // Display server info
    const hostname = serverData.Data?.hostname || serverData.hostname || 'Unknown Server';
    const players = serverData.Data?.clients || serverData.clients || 0;
    const maxPlayers = serverData.Data?.sv_maxClients || serverData.sv_maxClients || 0;
    
    console.log(chalk.green(`\n🎮 Server: ${hostname}`));
    console.log(chalk.green(`👥 Players: ${players}/${maxPlayers}`));

    // Start dumping process
    await dumper.startDump();

  } catch (error) {
    console.error(chalk.red(`\n❌ Error: ${error.message}`));
    if (error.code) {
      console.error(chalk.red(`Code: ${error.code}`));
    }
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log(chalk.yellow('\n\n⚠️  Process interrupted by user'));
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error(chalk.red('\n❌ Unhandled Rejection at:'), promise);
  console.error(chalk.red('Reason:'), reason);
  process.exit(1);
});

main().catch(console.error);