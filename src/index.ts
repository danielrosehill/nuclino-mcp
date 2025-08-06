#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import axios, { AxiosInstance } from 'axios';

// Environment variables
const API_KEY = process.env.NUCLINO_API_KEY;
const BASE_URL = process.env.NUCLINO_BASE_URL || 'https://api.nuclino.com/v1';

if (!API_KEY) {
  throw new Error('NUCLINO_API_KEY environment variable is required');
}

// Type definitions for Nuclino API responses
interface NuclinoWorkspace {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

interface NuclinoItem {
  id: string;
  title: string;
  content: string;
  workspace_id: string;
  parent_id?: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  url: string;
}

interface NuclinoUser {
  id: string;
  name: string;
  email: string;
}

interface NuclinoSearchResult {
  items: NuclinoItem[];
  total: number;
  page: number;
  per_page: number;
}

// Create an MCP server
const server = new McpServer({
  name: "nuclino-server",
  version: "1.0.0"
});

// Create axios instance for Nuclino API
const nuclinoApi: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
});

// Error handling helper
function handleApiError(error: any): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message;
    return `Nuclino API error (${status}): ${message}`;
  }
  return `Unexpected error: ${error.message}`;
}

// Tool: List workspaces
server.tool(
  "list_workspaces",
  {
    limit: z.number().min(1).max(100).optional().describe("Number of workspaces to return (1-100)"),
    offset: z.number().min(0).optional().describe("Number of workspaces to skip"),
  },
  async ({ limit = 20, offset = 0 }) => {
    try {
      const response = await nuclinoApi.get('/workspaces', {
        params: { limit, offset }
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Get workspace details
server.tool(
  "get_workspace",
  {
    workspace_id: z.string().describe("The ID of the workspace to retrieve"),
  },
  async ({ workspace_id }) => {
    try {
      const response = await nuclinoApi.get(`/workspaces/${workspace_id}`);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: List items in a workspace
server.tool(
  "list_items",
  {
    workspace_id: z.string().describe("The ID of the workspace"),
    parent_id: z.string().optional().describe("Parent item ID to list children of"),
    limit: z.number().min(1).max(100).optional().describe("Number of items to return (1-100)"),
    offset: z.number().min(0).optional().describe("Number of items to skip"),
  },
  async ({ workspace_id, parent_id, limit = 20, offset = 0 }) => {
    try {
      const params: any = { limit, offset };
      if (parent_id) {
        params.parent_id = parent_id;
      }

      const response = await nuclinoApi.get(`/workspaces/${workspace_id}/items`, {
        params
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Get item details
server.tool(
  "get_item",
  {
    item_id: z.string().describe("The ID of the item to retrieve"),
  },
  async ({ item_id }) => {
    try {
      const response = await nuclinoApi.get(`/items/${item_id}`);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Create a new item
server.tool(
  "create_item",
  {
    workspace_id: z.string().describe("The ID of the workspace"),
    title: z.string().describe("The title of the new item"),
    content: z.string().describe("The content of the new item (Markdown format)"),
    parent_id: z.string().optional().describe("Parent item ID (optional)"),
  },
  async ({ workspace_id, title, content, parent_id }) => {
    try {
      const payload: any = {
        title,
        content,
        workspace_id
      };

      if (parent_id) {
        payload.parent_id = parent_id;
      }

      const response = await nuclinoApi.post(`/workspaces/${workspace_id}/items`, payload);

      return {
        content: [
          {
            type: "text",
            text: `Successfully created item: ${response.data.title}\nID: ${response.data.id}\nURL: ${response.data.url}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Update an existing item
server.tool(
  "update_item",
  {
    item_id: z.string().describe("The ID of the item to update"),
    title: z.string().optional().describe("The new title of the item"),
    content: z.string().optional().describe("The new content of the item (Markdown format)"),
  },
  async ({ item_id, title, content }) => {
    try {
      const payload: any = {};
      if (title) payload.title = title;
      if (content) payload.content = content;

      const response = await nuclinoApi.patch(`/items/${item_id}`, payload);

      return {
        content: [
          {
            type: "text",
            text: `Successfully updated item: ${response.data.title}\nID: ${response.data.id}\nURL: ${response.data.url}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Delete an item
server.tool(
  "delete_item",
  {
    item_id: z.string().describe("The ID of the item to delete"),
  },
  async ({ item_id }) => {
    try {
      await nuclinoApi.delete(`/items/${item_id}`);

      return {
        content: [
          {
            type: "text",
            text: `Successfully deleted item with ID: ${item_id}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Search items
server.tool(
  "search_items",
  {
    query: z.string().describe("Search query"),
    workspace_id: z.string().optional().describe("Limit search to specific workspace"),
    limit: z.number().min(1).max(100).optional().describe("Number of results to return (1-100)"),
    offset: z.number().min(0).optional().describe("Number of results to skip"),
  },
  async ({ query, workspace_id, limit = 20, offset = 0 }) => {
    try {
      const params: any = { q: query, limit, offset };
      if (workspace_id) {
        params.workspace_id = workspace_id;
      }

      const response = await nuclinoApi.get('/search', { params });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: Get current user info
server.tool(
  "get_user_info",
  {},
  async () => {
    try {
      const response = await nuclinoApi.get('/user');

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool: List team members
server.tool(
  "list_team_members",
  {
    workspace_id: z.string().describe("The ID of the workspace"),
  },
  async ({ workspace_id }) => {
    try {
      const response = await nuclinoApi.get(`/workspaces/${workspace_id}/members`);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: handleApiError(error),
          },
        ],
        isError: true,
      };
    }
  }
);

// Start receiving messages on stdin and sending messages on stdout
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('Nuclino MCP server running on stdio');