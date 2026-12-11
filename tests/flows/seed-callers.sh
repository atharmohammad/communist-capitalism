#!/bin/sh
# Seeds a preview with made-up callers and payouts, one stage at a time.
# Usage: sh tests/flows/seed-callers.sh <previewAppId> <aliceAddress> <stage 0-3>
P=$1; A=$2; STAGE=$3; N=$(date +%s); W=$(( N - 9 * 86400 ))
row() { # id handle token closedAt payout pnl
  echo "{\"path\":\"calls/c$1\",\"document\":{\"botId\":\"official\",\"postId\":\"$1\",\"handle\":\"$2\",\"token\":\"$3\",\"direction\":\"long\",\"status\":\"closed\",\"tradeId\":\"t$1\",\"createdAt\":$(( $4 - 7200 ))}},"
  echo "{\"path\":\"trades/t$1\",\"document\":{\"botId\":\"official\",\"callId\":\"c$1\",\"handle\":\"$2\",\"token\":\"$3\",\"mint\":\"So11111111111111111111111111111111111111112\",\"direction\":\"long\",\"venue\":\"spot\",\"sizeUsd\":40,\"entryPrice\":1,\"stop\":0.9,\"target\":1.2,\"deadline\":$4,\"status\":\"closed\",\"exitPrice\":1.05,\"pnlUsd\":$6,\"shareBps\":5000,\"payoutUsd\":$5,\"openedAt\":$(( $4 - 7000 )),\"closedAt\":$4}},"
}
{
echo "["
case $STAGE in
0) echo "{\"path\":\"bots/official\",\"document\":{\"name\":\"Shill Me\",\"xHandle\":\"shillmebot\",\"ownerId\":\"agent\",\"official\":true,\"status\":\"live\",\"callerShareBps\":5000,\"listen\":\"anyone\",\"createdAt\":$W}},"
   echo "{\"path\":\"profiles/$A\",\"document\":{\"xHandle\":\"alice_calls\",\"wallet\":\"$A\"}},"
   echo "{\"path\":\"handles/alice_calls\",\"document\":{\"userId\":\"$A\",\"wallet\":\"$A\"}},"
   echo "{\"path\":\"callers/zed\",\"document\":{\"calls\":2,\"lastCallAt\":$N}},"
   echo "{\"path\":\"callers/alice_calls\",\"document\":{\"calls\":1,\"lastCallAt\":$N}},";;
1) row 1 ann WIF $W 20 40; row 2 bob BONK $(( W + 60 )) 5 10; row 3 bob JUP $(( W + 90 )) 0 -4;;
2) row 4 alice_calls BIRB $(( N - 3600 )) 12.4 24.8; row 5 ann SOL $(( N - 120 )) 3 6;;
3) row 6 bob SOL $(( N - 900 )) 6.2 12.4; row 7 bob JTO $(( N - 600 )) 6.2 12.4; row 8 cy PYTH $(( N - 300 )) 1.5 3; row 9 a_very_long_handle_ PENGU $(( N - 60 )) 0.75 1.5; row 10 dee WIF $(( N - 30 )) 0 -2;;
esac
echo "{\"path\":\"stats/official\",\"document\":{\"fundUsd\":100,\"cashUsd\":100}}"
echo "]"
} > /tmp/seed-callers.json
openapps data set-many --app-id $P --seed --from-json /tmp/seed-callers.json --json | tr -d '\n '
echo
