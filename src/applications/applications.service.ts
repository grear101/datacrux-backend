import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UpdateApplicationFormDto } from './dto/update-application-form.dto';

export interface ApplicationFormField {
  id: string;
  label: string;
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getForm(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { applicationFormTitle: true, applicationFormDescription: true, applicationFormFields: true },
    });
    return {
      title: client?.applicationFormTitle ?? null,
      description: client?.applicationFormDescription ?? null,
      fields: (client?.applicationFormFields as ApplicationFormField[] | null) ?? [],
    };
  }

  async updateForm(clientId: string, dto: UpdateApplicationFormDto) {
    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) data.applicationFormTitle = dto.title;
    if (dto.description !== undefined) data.applicationFormDescription = dto.description;
    if (dto.fields !== undefined) {
      // Any field missing an id is brand new - give it a short, stable
      // one now, so future answers and any future label edit both stay
      // correctly linked to it.
      data.applicationFormFields = dto.fields.map((f) => ({
        id: f.id || crypto.randomBytes(4).toString('hex'),
        label: f.label,
      }));
    }

    await this.prisma.client.update({ where: { id: clientId }, data });
    return this.getForm(clientId);
  }

  async listSubmissions(clientId: string) {
    const [form, submissions] = await Promise.all([
      this.getForm(clientId),
      this.prisma.applicationSubmission.findMany({
        where: { clientId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const fieldLabelById = new Map(form.fields.map((f) => [f.id, f.label]));

    return submissions.map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      answers: Object.entries((s.answers as Record<string, string>) ?? {}).map(([fieldId, value]) => ({
        label: fieldLabelById.get(fieldId) ?? '(removed field)',
        value,
      })),
    }));
  }

  async exportCsv(clientId: string): Promise<string> {
    const form = await this.getForm(clientId);
    const submissions = await this.prisma.applicationSubmission.findMany({
      where: { clientId },
      orderBy: { createdAt: 'asc' },
    });

    const header = ['Submitted At', ...form.fields.map((f) => f.label)];
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;

    const rows = submissions.map((s) => {
      const answers = (s.answers as Record<string, string>) ?? {};
      const cells = [s.createdAt.toISOString(), ...form.fields.map((f) => answers[f.id] ?? '')];
      return cells.map(escape).join(',');
    });

    return [header.map(escape).join(','), ...rows].join('\n');
  }

  // --- Called directly by AMARA's tool handlers in ConversationService ---

  /** Returns null if this business hasn't configured a form - AMARA never offers this capability in that case. */
  async getFormForAi(clientId: string) {
    const form = await this.getForm(clientId);
    if (form.fields.length === 0) {
      return null;
    }
    return form;
  }

  async submitApplication(clientId: string, conversationId: string, answers: Record<string, string>) {
    const submission = await this.prisma.applicationSubmission.create({
      data: { clientId, conversationId, answers },
    });

    const form = await this.getForm(clientId);
    const fieldLabelById = new Map(form.fields.map((f) => [f.id, f.label]));
    const readableAnswers = Object.entries(answers).map(([fieldId, value]) => ({
      label: fieldLabelById.get(fieldId) ?? fieldId,
      value,
    }));

    await this.notificationsService.notifyNewApplication(clientId, {
      submissionId: submission.id,
      formTitle: form.title ?? 'Application',
      answers: readableAnswers,
    });

    return { submissionId: submission.id, received: true };
  }
}
