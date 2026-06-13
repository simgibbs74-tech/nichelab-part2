// netlify/functions/ask.js
// This runs on Netlify's servers — users can never see this code or your API key.
// It receives a prompt from the frontend, calls Anthropic, and returns the text.

exports.handler = async function(event) {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  // Parse the request body
  var body;
  try {
    body = JSON.parse(event.body);
  } catch(e) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  var prompt = body.prompt;
  var maxTokens = body.max_tokens || 1100;

  if (!prompt) {
    return { statusCode: 400, body: JSON.stringify({ error: 'prompt is required' }) };
  }

  // The API key lives ONLY here, as an environment variable set in Netlify's dashboard
  // Users never see this — it never appears in the browser
  var apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: 'API key not configured on server' }) };
  }

  // Call Anthropic
  var response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }]
      })
    });
  } catch(e) {
    return { statusCode: 502, body: JSON.stringify({ error: 'Failed to reach Anthropic: ' + e.message }) };
  }

  var data;
  try {
    data = await response.json();
  } catch(e) {
    return { statusCode: 502, body: JSON.stringify({ error: 'Bad response from Anthropic' }) };
  }

  if (data.error) {
    return { statusCode: 400, body: JSON.stringify({ error: data.error.message }) };
  }

  // Extract the text and send it back
  var text = (data.content || [])
    .map(function(b) { return b.type === 'text' ? b.text : ''; })
    .join('')
    .replace(/```json|```/g, '')
    .trim();

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text })
  };
};
