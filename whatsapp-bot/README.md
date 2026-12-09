# Hilyah WhatsApp bot - Fly.io

## Deploy steps

1. Install Fly CLI, then: fly auth login
2. cd whatsapp-bot
3. fly launch --no-deploy --name hilyah-whatsapp-bot --region sin
4. fly volumes create wa_auth --size 1 --region sin
5. fly secrets set WHATSAPP_BOT_SECRET=change-me
6. fly deploy
7. fly logs  (scan QR from WhatsApp Linked Devices)
8. Amplify env:
   WHATSAPP_BOT_URL=https://hilyah-whatsapp-bot.fly.dev
   WHATSAPP_BOT_SECRET=same-secret
   Then redeploy Amplify.

Keep auto_stop off so WhatsApp stays connected. Fly free allowance is limited.
