import { getToolOrDynamicToolName } from 'ai'
import type { ToolUIPart, DynamicToolUIPart } from 'ai'
import ToolCall from '../ToolCall'
import CalculatorCard from './CalculatorCard'
import DateTimeCard from './DateTimeCard'
import SpreadsheetCard from './SpreadsheetCard'
import SpreadsheetBuilderCard from './SpreadsheetBuilderCard'
import FormulaCard from './FormulaCard'
import GasPreviewCard from './GasPreviewCard'
import GasBundleCard from './GasBundleCard'
import GasValidateCard from './GasValidateCard'

type ToolPart = ToolUIPart | DynamicToolUIPart

export default function ToolRenderer({ part }: { part: ToolPart }) {
  const name = getToolOrDynamicToolName(part)

  switch (name) {
    case 'calculatorTool':
    case 'calculator':
      return <CalculatorCard part={part} />
    case 'datetimeTool':
    case 'datetime':
      return <DateTimeCard part={part} />
    case 'create-spreadsheet':
    case 'spreadsheetBuilderTool':
      return <SpreadsheetBuilderCard parts={[part]} />
    case 'preview-spreadsheet':
    case 'spreadsheetPreviewTool':
    case 'export-excel':
    case 'excelExportTool':
      return <SpreadsheetCard part={part} />
    case 'excel-functions':
    case 'excelFunctionTool':
      return <FormulaCard part={part} />
    case 'preview-gas-app':
    case 'gasPreviewTool':
      return <GasPreviewCard part={part} />
    case 'build-gas-bundle':
    case 'gasBundleTool':
      return <GasBundleCard part={part} />
    case 'validate-gas-code':
    case 'gasValidateTool':
      return <GasValidateCard part={part} />
    default:
      return <ToolCall part={part} />
  }
}
