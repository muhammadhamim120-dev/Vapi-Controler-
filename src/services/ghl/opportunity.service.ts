import { ghlGet, ghlPost, ghlPut } from '../../api/ghl-http';
import { getGhlConfig } from '../../config';
import { logger } from '../../utils/logger';
import { GhlOpportunity, GhlPipeline } from '../../types/ghl';
import { resolveContactId } from './contact.service';

export interface CreateOpportunityInput {
  name: string;
  pipelineId?: string; // auto-resolved to the first pipeline if omitted
  pipelineStageId?: string; // auto-resolved to that pipeline's first stage
  status?: string; // defaults to "open"
  monetaryValue?: number;
  contactId?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export const ghlOpportunityService = {
  /** Pipelines (with their stages). GET /opportunities/pipelines?locationId= */
  async listPipelines(): Promise<GhlPipeline[]> {
    const cfg = getGhlConfig();
    logger.info('GHL: listing pipelines');
    const data = await ghlGet<any>('/opportunities/pipelines', {
      params: { locationId: cfg.locationId },
    });
    return (data.pipelines ?? []) as GhlPipeline[];
  },

  /** Default pipeline id + its first stage id. Auto-ID helper. */
  async resolveDefaultPipeline(): Promise<{ pipelineId: string; stageId?: string }> {
    const pipelines = await this.listPipelines();
    const p = pipelines[0];
    if (!p) throw new Error('No pipelines found in this location.');
    return { pipelineId: p.id, stageId: p.stages?.[0]?.id };
  },

  /** Create an opportunity. POST /opportunities/ */
  async create(input: CreateOpportunityInput): Promise<GhlOpportunity> {
    const cfg = getGhlConfig();
    let pipelineId = input.pipelineId;
    let stageId = input.pipelineStageId;
    if (!pipelineId) {
      const def = await this.resolveDefaultPipeline();
      pipelineId = def.pipelineId;
      stageId = stageId ?? def.stageId;
    }
    const contactId = await resolveContactId(input);
    logger.info(`GHL: creating opportunity "${input.name}" in pipeline ${pipelineId}`);

    const body: Record<string, unknown> = {
      locationId: cfg.locationId,
      pipelineId,
      name: input.name,
      status: input.status ?? 'open',
      contactId,
    };
    if (stageId) body.pipelineStageId = stageId;
    if (input.monetaryValue != null) body.monetaryValue = input.monetaryValue;

    const data = await ghlPost<any>('/opportunities/', body);
    return (data.opportunity ?? data) as GhlOpportunity;
  },

  /** Update an opportunity. PUT /opportunities/:id */
  async update(opportunityId: string, input: Record<string, unknown>): Promise<GhlOpportunity> {
    logger.info(`GHL: updating opportunity ${opportunityId}`);
    const data = await ghlPut<any>(`/opportunities/${opportunityId}`, input);
    return (data.opportunity ?? data) as GhlOpportunity;
  },

  /** Move an opportunity to a different pipeline stage. PUT /opportunities/:id */
  async moveStage(
    opportunityId: string,
    pipelineStageId: string,
    pipelineId?: string,
  ): Promise<GhlOpportunity> {
    logger.info(`GHL: moving opportunity ${opportunityId} to stage ${pipelineStageId}`);
    const body: Record<string, unknown> = { pipelineStageId };
    if (pipelineId) body.pipelineId = pipelineId;
    const data = await ghlPut<any>(`/opportunities/${opportunityId}`, body);
    return (data.opportunity ?? data) as GhlOpportunity;
  },
};
