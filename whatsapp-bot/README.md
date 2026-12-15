# Hilyah WhatsApp bot - Oracle Always Free

Unofficial WhatsApp Web bot (Baileys). Ban risk - use a spare number.

## 1. Oracle account
https://www.oracle.com/cloud/free/ - sign up, open Cloud Console.

## 2. Create Always Free VM
Compute -> Instances -> Create instance
- Ubuntu 22.04 or 24.04
- Always Free shape (A1.Flex or E2.1.Micro)
- Public IP on
- Download SSH private key
- Copy Public IP when Running

## 3. Open port 3100
Subnet -> Security List -> Ingress: TCP 3100 from 0.0.0.0/0

On VM after SSH:
sudo iptables -I INPUT -p tcp --dport 3100 -j ACCEPT

## 4. SSH (Windows PowerShell)
ssh -i "path\to\private-key.key" ubuntu@YOUR_PUBLIC_IP

## 5. Install Node 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

## 6. Upload bot (from PC)
scp -i "path\to\private-key.key" -r "C:\Users\Mahvia Sajjad\Desktop\ecoom-wallet-app\whatsapp-bot" ubuntu@YOUR_PUBLIC_IP:~/

## 7. Run on server
cd ~/whatsapp-bot
rm -rf node_modules
npm install
export WHATSAPP_BOT_SECRET=change-me
export PORT=3100
npm start
# Scan QR: WhatsApp -> Linked Devices
# Ctrl+C then:
sudo npm install -g pm2
WHATSAPP_BOT_SECRET=change-me PORT=3100 WHATSAPP_REPLY_WEBHOOK_URL=https://hilyahwallet-admin.vercel.app/api/whatsapp/incoming ADMIN_CRON_URL=https://hilyahwallet-admin.vercel.app/api/cron/jobs ADMIN_CRON_SECRET=your-cron-secret ADMIN_CRON_INTERVAL_MS=300000 pm2 start index.js --name hilyah-wa
pm2 save
pm2 startup

## 8. Amplify env (redeploy)
WHATSAPP_BOT_URL=http://YOUR_PUBLIC_IP:3100
WHATSAPP_BOT_SECRET=change-me

Customer replies (YES / NO / other) are posted to:
WHATSAPP_REPLY_WEBHOOK_URL → /api/whatsapp/incoming
Order fields: whatsappConfirmation = confirmed | cancelled | pending

## Admin jobs (no need to open admin panel)
The bot calls the admin cron URL every 5 minutes:
- ADMIN_CRON_URL=https://hilyahwallet-admin.vercel.app/api/cron/jobs
- ADMIN_CRON_SECRET=same as CRON_SECRET on Vercel admin
- ADMIN_CRON_INTERVAL_MS=300000

That runs WhatsApp confirmation/tracking send-next + Gemini address checks.

Test: http://YOUR_PUBLIC_IP:3100/health
