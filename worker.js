import webpush from 'web-push';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (url.pathname === '/subscribe' && request.method === 'POST') {
      try {
        const subscription = await request.json();
        const key = 'sub:' + subscription.endpoint;
        await env.SUBSCRIPTIONS.put(key, JSON.stringify(subscription));
        return new Response('OK', { headers: corsHeaders });
      } catch (e) {
        return new Response('Error: ' + e.message, { status: 500, headers: corsHeaders });
      }
    }

    return new Response('Not found', { status: 404, headers: corsHeaders });
  },

  async scheduled(controller, env, ctx) {
    webpush.setVapidDetails(
      'mailto:your@email.com', // ЗАМЕНИТЕ НА ВАШ EMAIL
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY
    );

    const list = await env.SUBSCRIPTIONS.list();

    for (const key of list.keys) {
      const subData = await env.SUBSCRIPTIONS.get(key.name);
      if (!subData) continue;

      const subscription = JSON.parse(subData);
      const payload = JSON.stringify({
        title: '⏰ Тест с сервера',
        body: 'Это push с Cloudflare Worker! Цепочка работает.',
        url: '/'
      });

      try {
        await webpush.sendNotification(subscription, payload);
        console.log('Sent to:', key.name);
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await env.SUBSCRIPTIONS.delete(key.name);
          console.log('Deleted expired:', key.name);
        } else {
          console.error('Send error:', err);
        }
      }
    }
  }
};
