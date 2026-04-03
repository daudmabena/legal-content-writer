#!/usr/bin/env node

/**
 * legal-mcp-server.js
 * Production-ready, dependency-free MCP stdio server for legal content workflows.
 */

const SERVER_INFO = {
  name: "legal-content-writer-mcp",
  version: "1.0.0",
};

const PROTOCOL_VERSION = "2024-11-05";

const DOCUMENT_TYPES = new Set([
  "terms_of_service",
  "privacy_policy",
  "cookie_policy",
  "disclaimer",
  "contact_page",
]);

function writeMessage(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function makeTextResult(text) {
  return { content: [{ type: "text", text }] };
}

function toStringSafe(value) {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  return String(value);
}

function validateString(value, fieldName, { required = true } = {}) {
  const normalized = toStringSafe(value).trim();
  if (required && normalized.length === 0) {
    throw new Error(`Missing required field: ${fieldName}`);
  }
  return normalized;
}

function buildDraftTemplate({
  documentType,
  companyName,
  websiteName,
  jurisdiction,
  effectiveDate,
  businessModel,
  contactEmail,
  extraContext,
}) {
  const titleMap = {
    terms_of_service: "Terms of Service",
    privacy_policy: "Privacy Policy",
    cookie_policy: "Cookie Policy",
    disclaimer: "Disclaimer",
    contact_page: "Contact Us",
  };

  const title = titleMap[documentType] ?? "Legal Document";
  const maybeContext = extraContext ? `\nAdditional context:\n${extraContext}\n` : "";

  return `# ${title}

Effective date: ${effectiveDate}

## 1. Introduction
This ${title.toLowerCase()} applies to ${websiteName} operated by ${companyName}.
It is intended for users located in ${jurisdiction}.

## 2. About our service
Business model: ${businessModel}

## 3. Your rights and responsibilities
- Users must provide accurate information.
- Users must comply with applicable laws in ${jurisdiction}.
- We may update this document and will publish changes on ${websiteName}.

## 4. Data and privacy
- We process information necessary to provide and improve our services.
- We retain data only as long as necessary for business and legal obligations.
- For privacy requests, contact: ${contactEmail}

## 5. Limitation and legal notices
This content is a drafting template and not legal advice.
Review with qualified legal counsel before publishing.

## 6. Contact
If you have questions about this ${title.toLowerCase()}, contact ${contactEmail}.
${maybeContext}
## Counsel review required
Replace placeholders and jurisdiction-specific clauses before publication.
`;
}

function reviewLegalCopy({ content, requiredSections }) {
  const text = validateString(content, "content");
  const sections = Array.isArray(requiredSections)
    ? requiredSections.map((s) => toStringSafe(s).trim()).filter(Boolean)
    : [];

  const normalized = text.toLowerCase();
  const findings = [];

  if (!normalized.includes("effective date")) {
    findings.push("Missing section: Effective date");
  }
  if (!normalized.includes("contact")) {
    findings.push("Missing section: Contact information");
  }
  if (!normalized.includes("not legal advice")) {
    findings.push('Recommended disclaimer missing: "not legal advice"');
  }

  for (const section of sections) {
    if (!normalized.includes(section.toLowerCase())) {
      findings.push(`Missing required section: ${section}`);
    }
  }

  const score = Math.max(0, 100 - findings.length * 12);
  const verdict =
    findings.length === 0
      ? "Looks complete for a draft. Counsel review still required."
      : "Draft has gaps that should be fixed before publication.";

  return {
    score,
    verdict,
    findings,
  };
}

function buildComplianceChecklist({ documentType, jurisdiction }) {
  const docType = validateString(documentType, "documentType");
  const geo = validateString(jurisdiction, "jurisdiction");

  const common = [
    "Confirm legal entity name and registered address are correct",
    "Add effective date and document version",
    "Provide a valid privacy/contact email",
    "Ensure plain-language wording matches product behavior",
    "Get final review from qualified legal counsel",
  ];

  const byType = {
    privacy_policy: [
      "List categories of personal data collected",
      "Document legal bases for processing where required",
      "Describe retention periods and deletion process",
      "Explain user rights request workflow",
      "List third-party processors and transfer safeguards",
    ],
    terms_of_service: [
      "Define acceptable use and prohibited conduct",
      "Include payment/refund terms if applicable",
      "Include suspension/termination conditions",
      "Include liability limitations enforceable in target region",
      "Specify governing law and dispute process",
    ],
    cookie_policy: [
      "List cookie categories and purposes",
      "Disclose cookie durations",
      "Explain consent and preference management",
      "Describe third-party cookie providers",
      "Link to privacy policy",
    ],
    disclaimer: [
      "State informational-purpose limitation",
      "Disclose professional advice boundaries",
      "Define limitation of liability language",
      "Add affiliate/sponsorship disclosures if applicable",
      "Ensure claims are supportable and non-misleading",
    ],
    contact_page: [
      "Provide official support and legal contact channels",
      "State expected response timelines",
      "Include data-handling notice for contact forms",
      "Provide region-specific contact details when required",
      "Confirm anti-spam and abuse protections",
    ],
  };

  const typeSpecific = byType[docType] ?? [];
  const checklist = [...common, ...typeSpecific];

  return { jurisdiction: geo, documentType: docType, checklist };
}

const TOOLS = [
  {
    name: "draft_legal_document",
    description:
      "Generate a structured legal-document draft template for websites.",
    inputSchema: {
      type: "object",
      properties: {
        documentType: {
          type: "string",
          enum: Array.from(DOCUMENT_TYPES),
        },
        companyName: { type: "string" },
        websiteName: { type: "string" },
        jurisdiction: { type: "string" },
        effectiveDate: { type: "string" },
        businessModel: { type: "string" },
        contactEmail: { type: "string" },
        extraContext: { type: "string" },
      },
      required: [
        "documentType",
        "companyName",
        "websiteName",
        "jurisdiction",
        "effectiveDate",
        "businessModel",
        "contactEmail",
      ],
      additionalProperties: false,
    },
  },
  {
    name: "review_legal_copy",
    description:
      "Review legal copy and return completeness findings plus a draft quality score.",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string" },
        requiredSections: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["content"],
      additionalProperties: false,
    },
  },
  {
    name: "get_compliance_checklist",
    description:
      "Return a practical pre-publication checklist by document type and jurisdiction.",
    inputSchema: {
      type: "object",
      properties: {
        documentType: { type: "string" },
        jurisdiction: { type: "string" },
      },
      required: ["documentType", "jurisdiction"],
      additionalProperties: false,
    },
  },
];

function handleToolCall(toolName, args) {
  const safeArgs = args && typeof args === "object" ? args : {};

  if (toolName === "draft_legal_document") {
    const documentType = validateString(safeArgs.documentType, "documentType");
    if (!DOCUMENT_TYPES.has(documentType)) {
      throw new Error(
        `Invalid documentType "${documentType}". Allowed: ${Array.from(
          DOCUMENT_TYPES
        ).join(", ")}`
      );
    }

    const draft = buildDraftTemplate({
      documentType,
      companyName: validateString(safeArgs.companyName, "companyName"),
      websiteName: validateString(safeArgs.websiteName, "websiteName"),
      jurisdiction: validateString(safeArgs.jurisdiction, "jurisdiction"),
      effectiveDate: validateString(safeArgs.effectiveDate, "effectiveDate"),
      businessModel: validateString(safeArgs.businessModel, "businessModel"),
      contactEmail: validateString(safeArgs.contactEmail, "contactEmail"),
      extraContext: validateString(safeArgs.extraContext, "extraContext", {
        required: false,
      }),
    });

    return makeTextResult(draft);
  }

  if (toolName === "review_legal_copy") {
    const result = reviewLegalCopy({
      content: safeArgs.content,
      requiredSections: safeArgs.requiredSections,
    });

    return makeTextResult(JSON.stringify(result, null, 2));
  }

  if (toolName === "get_compliance_checklist") {
    const result = buildComplianceChecklist({
      documentType: safeArgs.documentType,
      jurisdiction: safeArgs.jurisdiction,
    });

    return makeTextResult(JSON.stringify(result, null, 2));
  }

  throw new Error(`Unknown tool: ${toolName}`);
}

function sendResponse(id, result) {
  writeMessage({
    jsonrpc: "2.0",
    id,
    result,
  });
}

function sendError(id, code, message) {
  writeMessage({
    jsonrpc: "2.0",
    id,
    error: { code, message },
  });
}

function handleRequest(message) {
  const { id, method, params } = message;

  try {
    if (method === "initialize") {
      sendResponse(id, {
        protocolVersion: PROTOCOL_VERSION,
        serverInfo: SERVER_INFO,
        capabilities: {
          tools: {},
        },
      });
      return;
    }

    if (method === "notifications/initialized") {
      return;
    }

    if (method === "tools/list") {
      sendResponse(id, { tools: TOOLS });
      return;
    }

    if (method === "tools/call") {
      const toolName = validateString(params?.name, "name");
      const result = handleToolCall(toolName, params?.arguments);
      sendResponse(id, result);
      return;
    }

    if (id !== undefined) {
      sendError(id, -32601, `Method not found: ${method}`);
    }
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Unknown error";
    if (id !== undefined) {
      sendError(id, -32000, messageText);
    } else {
      process.stderr.write(`${messageText}\n`);
    }
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;

  let newlineIndex = buffer.indexOf("\n");
  while (newlineIndex !== -1) {
    const line = buffer.slice(0, newlineIndex).trim();
    buffer = buffer.slice(newlineIndex + 1);

    if (line.length > 0) {
      try {
        const message = JSON.parse(line);
        handleRequest(message);
      } catch (error) {
        const messageText =
          error instanceof Error ? error.message : "Invalid JSON input";
        process.stderr.write(`Failed to parse input: ${messageText}\n`);
      }
    }

    newlineIndex = buffer.indexOf("\n");
  }
});

process.stdin.on("end", () => {
  process.exit(0);
});
