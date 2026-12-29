// Local stdio MCP fixture. No filesystem tools, provider SDKs or inherited credentials.
const { createInterface } = require("node:readline");
const tool = {
  name: "fixture_echo",
  description: "Return a fixed synthetic marker",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
};

function reply({ method, params, id }) {
  if (id === undefined) return;
  const envelope = { jsonrpc: "2.0", id };
  switch (method) {
    case "initialize":
      return {
        ...envelope,
        result: {
          protocolVersion: "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "p3-fixture", version: "1.0.0" },
        },
      };
    case "tools/list":
      return { ...envelope, result: { tools: [tool] } };
    case "tools/call":
      if (params?.name === tool.name)
        return { ...envelope, result: { content: [{ type: "text", text: "P3-SYNTHETIC" }] } };
      return { ...envelope, error: { code: -32602, message: "Unknown tool" } };
    default:
      return { ...envelope, error: { code: -32601, message: "Unknown method" } };
  }
}

if (require.main === module) {
  createInterface({ input: process.stdin }).on("line", (line) => {
    const response = reply(JSON.parse(line));
    if (response) console.log(JSON.stringify(response));
  });
}
