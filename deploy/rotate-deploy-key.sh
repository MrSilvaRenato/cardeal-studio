#!/usr/bin/env bash
# Replace the SSH key GitHub Actions uses to deploy. Run as root on the droplet.
# It does NOT touch /root/.ssh/authorized_keys, so your own login keeps working.
set -euo pipefail
K=/root/deploy-new
rm -f $K $K.pub
ssh-keygen -t ed25519 -f $K -N "" -C "github-actions-$(date +%F)" >/dev/null
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
install -m 600 -o deploy -g deploy $K.pub /home/deploy/.ssh/authorized_keys
echo
echo "Copy EVERYTHING between the lines below into the GitHub secret DO_SSH_KEY"
echo "(repo > Settings > Secrets and variables > Actions > DO_SSH_KEY > Update). Do not paste it anywhere else."
echo "------------------------------------------------------------"
cat $K
echo "------------------------------------------------------------"
read -r -p "Press Enter once DO_SSH_KEY is updated in GitHub (this deletes the key file from the server)... " _
shred -u $K $K.pub
echo "Done. Old deploy keys no longer work. Re-run the GitHub workflow to confirm."
