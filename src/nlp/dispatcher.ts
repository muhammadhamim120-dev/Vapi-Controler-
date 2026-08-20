import { Command } from './parser';
import { assistantCommands } from '../commands/assistant.commands';
import { callCommands } from '../commands/call.commands';
import { promptCommands } from '../commands/prompt.commands';
import { phoneNumberCommands } from '../commands/phone-number.commands';
import { toolCommands } from '../commands/tool.commands';

/**
 * Dispatcher: execute a parsed Command by calling the appropriate handler.
 *
 * It validates that required fields were actually extracted (the parser can
 * legitimately fail to find, say, an assistant name) and returns a friendly
 * message rather than throwing on user error. Genuine API/network failures
 * propagate to the CLI, which renders them uniformly.
 */
export async function dispatch(command: Command): Promise<string> {
  switch (command.type) {
    case 'help':
      return HELP_TEXT;

    case 'assistant.create':
      if (!command.name) return needs('a name, e.g. create assistant named "Support Bot"');
      return assistantCommands.create({ name: command.name, purpose: command.purpose });

    case 'assistant.list':
      return assistantCommands.list();

    case 'assistant.get':
      if (!command.ref) return needs('which assistant, e.g. show assistant "Support Bot"');
      return assistantCommands.get(command.ref);

    case 'assistant.delete':
      if (!command.ref) return needs('which assistant to delete');
      return assistantCommands.remove(command.ref);

    case 'prompt.system':
      if (!command.ref || !command.prompt) return needs('an assistant and the new prompt text');
      return promptCommands.updateSystemPrompt(command.ref, command.prompt);

    case 'prompt.firstMessage':
      if (!command.ref || !command.message) return needs('an assistant and the new first message');
      return promptCommands.updateFirstMessage(command.ref, command.message);

    case 'prompt.voice':
      if (!command.ref || !command.provider || !command.voiceId) {
        return needs('an assistant and a voice, e.g. change voice of "Support Bot" to 11labs rachel');
      }
      return promptCommands.changeVoice(command.ref, command.provider, command.voiceId);

    case 'prompt.model':
      if (!command.ref || !command.provider || !command.model) {
        return needs('an assistant and a model, e.g. change model of "Support Bot" to openai gpt-4o');
      }
      return promptCommands.changeModel(command.ref, command.provider, command.model);

    case 'call.start':
      return callCommands.start({
        assistant: command.assistant,
        toNumber: command.toNumber,
        phoneNumberId: command.phoneNumberId,
      });

    case 'call.end':
      if (!command.id) return needs('a call id, e.g. end call <id>');
      return callCommands.end(command.id);

    case 'call.list':
      return callCommands.list();

    case 'call.get':
      if (!command.id) return needs('a call id, e.g. show call <id>');
      return callCommands.get(command.id);

    case 'phone.list':
      return phoneNumberCommands.list();

    case 'phone.assign':
      if (!command.phoneRef || !command.assistantRef) {
        return needs('a phone number and an assistant, e.g. assign +15551234567 to "Support Bot"');
      }
      return phoneNumberCommands.assign(command.phoneRef, command.assistantRef);

    case 'tool.list':
      return toolCommands.list();

    case 'tool.attach':
      if (!command.toolId || !command.assistantRef) {
        return needs('a tool id and an assistant, e.g. attach tool <id> to "Support Bot"');
      }
      return toolCommands.attach(command.assistantRef, command.toolId);

    case 'tool.remove':
      if (!command.toolId || !command.assistantRef) {
        return needs('a tool id and an assistant, e.g. remove tool <id> from "Support Bot"');
      }
      return toolCommands.remove(command.assistantRef, command.toolId);

    case 'unknown':
      return `Sorry, I didn't understand: "${command.input}".\nType "help" to see what I can do.`;

    default:
      // Exhaustiveness guard: if a new Command variant is added and not handled,
      // TypeScript flags this line at compile time.
      return assertNever(command);
  }
}

function needs(what: string): string {
  return `I need ${what}.`;
}

function assertNever(x: never): never {
  throw new Error(`Unhandled command: ${JSON.stringify(x)}`);
}

export const HELP_TEXT = `Vapi Controller AI — natural language commands

Assistants:
  • create a customer support assistant named "Support Bot"
  • list assistants
  • show assistant "Support Bot"
  • delete assistant "Support Bot"

Prompts / voice / model:
  • update the prompt of "Support Bot" to "You are a friendly support agent."
  • change the first message of "Support Bot" to "Hi, thanks for calling!"
  • change voice of "Support Bot" to 11labs rachel
  • change model of "Support Bot" to openai gpt-4o

Calls:
  • start a call with "Support Bot" to +15551234567 from <phoneNumberId>
  • end call <callId>
  • list calls          (a.k.a. "call history")
  • show call <callId>

Phone numbers:
  • list phone numbers
  • assign +15551234567 to "Support Bot"

Tools:
  • list tools
  • attach tool <toolId> to "Support Bot"
  • remove tool <toolId> from "Support Bot"

Other:
  • help        show this message
  • exit / quit leave the interactive session`;
