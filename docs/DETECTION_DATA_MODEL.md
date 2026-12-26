# CYBERSHIELD AI 2.0 — Detection Data Model

> **Source:** `src/types/detection.ts`

- **`DetectionRecord`:** `detectionId`, `sourceRecordId`, `timestamp`, `sourceIP`, `destIP`, `protocol`, `port`, `ruleScore` (`[0..1]`), `severity`, `riskLabel`, `detectionMethod` (`"RULE-BASED BASELINE"`), `triggeredRuleIds`, `triggeredRules`, `explanation`, `missingEvidence`, `dataOrigin`, `sourceLabel`, `features`, `reviewStatus`, `analystNotes`.
- **`AttackCategoryAssessment`:** `id`, `category`, `supportState` (`"INDICATOR_FOUND" | "NO_INDICATOR" | "INSUFFICIENT_TELEMETRY"`), `detectorType`, `evidenceSummary`, `missingTelemetry`, `matchedRecordIds`, `relatedSourceIPs`, `relatedDestIPs`, `highestSeverity`.
- **`MlDatasetSummary`:** `fileName`, `fileSizeBytes`, `rowCount`, `columnCount`, `columns` (`name`, `inferredType`, `missingCount`, `sampleValues`), `uploadedAt`.
