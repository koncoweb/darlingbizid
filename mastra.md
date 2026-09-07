mastra.md
Server URL

https://gateway-api.mastra.ai/v1

Save your API key now — this is the only time it will be shown. Once you leave or refresh this page, this key cannot be retrieved. You'll have to generate a new one from the project settings.

msk_775d3f96650463800335f65d906dc5df

Run this command in your terminal to send your first request.

curl -X POST https://gateway-api.mastra.ai/v1/chat/completions \
  -H "Authorization: Bearer msk_775d3f96650463800335f65d906dc5df" \
  -H "Content-Type: application/json" \
  -H "x-resource-id: f33ed2b0b4485b5f5a00b55c" \
  -H "x-thread-id: onboarding-f33ed2b0b4485b5f5a00b55c" \
  -d '{"model":"gpt-5-mini","messages":[{"role":"user","content":"Hello!"