import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as ServerConfig from "../config.ts";
import * as TriageService from "./TriageService.ts";

const TestLayer = TriageService.layer.pipe(
  Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "p3-triage-" })),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

it.effect("prepares local support without Git, account details or profile paths in context", () =>
  Effect.gen(function* () {
    const config = yield* ServerConfig.ServerConfig;
    const fs = yield* FileSystem.FileSystem;
    const triage = yield* TriageService.TriageService;
    const { prompt } = yield* triage.prepare({ client: {} });
    assert.include(prompt, "triage-playbook.md");
    const root = `${config.stateDir}/triage`;
    const [session] = yield* fs.readDirectory(root);
    const context = yield* fs.readFileString(`${root}/${session}/context.md`);
    assert.match(context, /^P3 desktop build \S+ on \S+ \S+ \S+\n$/);
    assert.isFalse(yield* fs.exists(`${config.baseDir}/source`));
  }).pipe(Effect.provide(TestLayer)),
);
