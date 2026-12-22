import { ClaudeAI } from './ai';
import { createMockAI } from '@mock';
import { initialState } from '../../src/core/interviewMachine';
import { buildMarkdown } from '../../src/core/markdownWrite';
import { setupSchema } from '../../src/core/interviewSetup';
const app = document.getElementById('app');
const ai = createMockAI ? createMockAI() : new ClaudeAI();
if (app) app.textContent = 'Phòng phỏng vấn ' + typeof ai + initialState().phase + typeof buildMarkdown + typeof setupSchema;
