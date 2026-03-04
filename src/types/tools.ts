/**
 * Tool definitions for Claude agents
 */

export const READ_FILE_TOOL = {
  name: 'read_file',
  description: 'Read the contents of a file from the target application',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Path to the file relative to target application root',
      },
    },
    required: ['path'],
  },
};

export const LIST_FILES_TOOL = {
  name: 'list_files',
  description: 'List files in a directory of the target application',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Path to the directory relative to target application root (use "." for root)',
      },
      recursive: {
        type: 'boolean',
        description: 'Whether to list files recursively',
      },
    },
    required: ['path'],
  },
};

export const WRITE_FILE_TOOL = {
  name: 'write_file',
  description: 'Queue a file change to be written (will be approved by human before execution)',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Path to the file relative to target application root',
      },
      operation: {
        type: 'string',
        enum: ['create', 'modify', 'delete'],
        description: 'Type of operation to perform',
      },
      content: {
        type: 'string',
        description: 'File content (required for create/modify)',
      },
      reason: {
        type: 'string',
        description: 'Explanation of why this change is needed',
      },
    },
    required: ['path', 'operation', 'reason'],
  },
};

export const RUN_BACKEND_TESTS_TOOL = {
  name: 'run_backend_tests',
  description: 'Run Spring Boot tests for the backend application',
  input_schema: {
    type: 'object',
    properties: {},
  },
};

export const RUN_TYPECHECK_TOOL = {
  name: 'run_typecheck',
  description: 'Run TypeScript type checking for the frontend application',
  input_schema: {
    type: 'object',
    properties: {},
  },
};
