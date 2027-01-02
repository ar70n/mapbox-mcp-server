// Copyright (c) Mapbox, Inc.
// Licensed under the MIT License.

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { HttpRequest } from '../../utils/types.js';
import { BaseTool } from '../BaseTool.js';
import type { SearchDocsInput } from './SearchDocsTool.input.schema.js';
import { SearchDocsSchema } from './SearchDocsTool.input.schema.js';
import { searchDocsIndex, type DocEntry } from '../../utils/docsSearchIndex.js';

function formatResults(entries: DocEntry[], unavailable: string[]): string {
  const note =
    unavailable.length > 0
      ? `\n\nNote: could not load the docs index for ${unavailable.join(', ')}, so results from ${unavailable.length === 1 ? 'it' : 'them'} are missing.`
      : '';
  if (entries.length === 0) {
    return `No results found.${note}`;
  }

  return (
    entries
      .map((entry, i) => {
        const lines = [
          `${i + 1}. **${entry.title}** (${entry.product})`,
          `   URL: ${entry.url}`
        ];
        if (entry.description) {
          lines.push(`   > ${entry.description}`);
        }
        return lines.join('\n');
      })
      .join('\n\n') + note
  );
}

export class SearchDocsTool extends BaseTool<typeof SearchDocsSchema> {
  name = 'search_mapbox_docs_tool';
  description =
    'Search Mapbox documentation by keyword or natural language query. ' +
    'Searches across API reference, GL JS, Help Center, Style Spec, Studio, ' +
    'Search JS, iOS/Android Maps and Navigation SDKs, and Tilesets. ' +
    'Returns ranked results with titles, URLs, and descriptions. ' +
    'Use get_document_tool to fetch the full content of a result page.';
  readonly annotations = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
    title: 'Search Mapbox Docs Tool'
  };

  private httpRequest: HttpRequest;

  constructor(params: { httpRequest: HttpRequest }) {
    super({ inputSchema: SearchDocsSchema });
    this.httpRequest = params.httpRequest;
  }

  protected async execute(input: SearchDocsInput): Promise<CallToolResult> {
    try {
      const { results, unavailable } = await searchDocsIndex(
        input.query,
        input.limit,
        this.httpRequest
      );
      return {
        content: [{ type: 'text', text: formatResults(results, unavailable) }],
        isError: false
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        content: [{ type: 'text', text: `Search failed: ${message}` }],
        isError: true
      };
    }
  }
}
