import { http, USE_MOCK } from '../lib/api';
import { api as mockApi } from '../lib/legacyApi';
import type { VaultDocument } from '../types';
import { unwrapMock } from './serviceUtils';

export interface VaultMetadata {
  name?: string;
  dob?: string;
  fileSizeKB?: number;
  issuedOn?: string;
  expiresOn?: string;
}

export interface VaultDocumentPayload {
  type: string;
  ciphertext: string;
  iv: string;
  sha256: string;
  metadata: VaultMetadata;
  merkleRoot: string;
  leaves: string[];
}

export interface VaultStateUpdate {
  merkleRoot: string;
  leaves: string[];
}

export const vaultService = {
  async list(): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.getVault());
    const { data } = await http.get<unknown>('vault');
    return data;
  },

  async getDocument(id: string): Promise<unknown> {
    if (USE_MOCK) {
      const docs = unwrapMock(await mockApi.getVault());
      const document = docs.find((doc) => doc.id === id);
      if (!document) throw new Error('Document not found.');
      return document;
    }
    const { data } = await http.get<unknown>(`vault/docs/${encodeURIComponent(id)}`);
    return data;
  },

  async addDocument(payload: VaultDocumentPayload): Promise<unknown> {
    if (USE_MOCK) {
      const result = await mockApi.addVaultDoc({
        ...payload,
        metadata: {
          holderName: payload.metadata.name || '',
          idNumber: '',
          issuer: 'Self uploaded',
          issueDate: payload.metadata.issuedOn || '',
          fileName: 'uploaded-document',
          mimeType: 'application/octet-stream',
        },
        sizeBytes: payload.metadata.fileSizeKB
          ? Math.round(payload.metadata.fileSizeKB * 1024)
          : undefined,
      });
      return unwrapMock(result);
    }
    const { data } = await http.post<unknown>('vault/docs', payload);
    return data;
  },

  async deleteDocument(id: string, state: VaultStateUpdate): Promise<unknown> {
    if (USE_MOCK) {
      const result = await mockApi.deleteVaultDoc(id);
      return unwrapMock(result);
    }
    const { data } = await http.delete<unknown>(
      `vault/docs/${encodeURIComponent(id)}`,
      { data: state }
    );
    return data;
  },
};
