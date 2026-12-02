#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: check-backend-image.sh IMAGE" >&2
  exit 2
fi

docker run --rm --entrypoint node "$1" --input-type=module -e '
  import assert from "node:assert/strict";
  import { ConfigModule } from "@nestjs/config";
  import { chromium } from "playwright";
  import "./dist/modules/itineraries/pdf-text.js";

  // Check the pruned dependency graph without bootstrapping Nest or connecting a DB.
  process.env.MONGODB_URI = "module-import-only";
  process.env.JWT_ACCESS_SECRET = "module-import-only";
  await import("./dist/app.module.js");
  await ConfigModule.envVariablesLoaded;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.setContent("<h1>Deployment PDF smoke check</h1>");
    const pdf = await page.pdf({ format: "A4" });
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  } finally {
    await browser.close();
  }
'
