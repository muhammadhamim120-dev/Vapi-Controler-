import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlOpportunityService } from '../../../services/ghl/opportunity.service';
import {
  ghlOpportunitySchema,
  ghlPipelineListSchema,
} from '../../ghl-schemas';

export const ghlOpportunityTools = [
  defineTool({
    name: 'ghl_list_pipelines',
    description:
      'List GoHighLevel opportunity pipelines and their stages (with ids). Use to find ' +
      'a pipelineId and pipelineStageId for creating or moving opportunities.',
    inputSchema: {},
    outputData: ghlPipelineListSchema,
    async handler() {
      const data = await ghlOpportunityService.listPipelines();
      return { summary: `Found ${data.length} pipeline(s).`, data };
    },
  }),

  defineTool({
    name: 'ghl_create_opportunity',
    description:
      'Create an opportunity. pipelineId + pipelineStageId default to the first ' +
      'pipeline/stage if omitted. Identify the contact by contactId OR ' +
      'contactEmail/contactPhone (looked up automatically).',
    inputSchema: {
      name: z.string().min(1).describe('Opportunity name/title.'),
      pipelineId: z.string().optional().describe('Pipeline id; defaults to the first pipeline.'),
      pipelineStageId: z.string().optional().describe('Stage id; defaults to the pipeline\'s first stage.'),
      status: z.string().optional().describe('Status: open | won | lost | abandoned (default open).'),
      monetaryValue: z.number().optional().describe('Deal value.'),
      contactId: z.string().optional().describe('Contact id (or use contactEmail/contactPhone).'),
      contactEmail: z.string().optional().describe('Contact email to look up.'),
      contactPhone: z.string().optional().describe('Contact phone to look up.'),
    },
    outputData: ghlOpportunitySchema,
    async handler(input) {
      const data = await ghlOpportunityService.create(input);
      return { summary: `Created opportunity "${data.name ?? input.name}" (${data.id}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_update_opportunity',
    description:
      'Update an opportunity by id (name, status, monetaryValue, etc.).',
    inputSchema: {
      opportunityId: z.string().min(1).describe('The opportunity id.'),
      name: z.string().optional(),
      status: z.string().optional().describe('open | won | lost | abandoned.'),
      monetaryValue: z.number().optional(),
    },
    outputData: ghlOpportunitySchema,
    async handler(input) {
      const { opportunityId, ...changes } = input;
      const data = await ghlOpportunityService.update(opportunityId, changes);
      return { summary: `Updated opportunity ${opportunityId}.`, data };
    },
  }),

  defineTool({
    name: 'ghl_move_opportunity_stage',
    description:
      'Move an opportunity to a different pipeline stage. Use ghl_list_pipelines to ' +
      'find the target pipelineStageId.',
    inputSchema: {
      opportunityId: z.string().min(1).describe('The opportunity id.'),
      pipelineStageId: z.string().min(1).describe('The target stage id.'),
      pipelineId: z.string().optional().describe('Pipeline id (if moving across pipelines).'),
    },
    outputData: ghlOpportunitySchema,
    async handler(input) {
      const data = await ghlOpportunityService.moveStage(
        input.opportunityId,
        input.pipelineStageId,
        input.pipelineId,
      );
      return { summary: `Moved opportunity ${input.opportunityId} to stage ${input.pipelineStageId}.`, data };
    },
  }),
];
