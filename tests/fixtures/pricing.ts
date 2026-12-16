export const usdcMint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const jupMint = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';

export const coinGeckoSolResponse = {
  solana: {
    usd: 57.51,
    usd_24h_change: 0.0029042116950733,
  },
};

export const geckoTerminalPriceResponse = {
  data: {
    id: 'fixture',
    type: 'simple_token_price',
    attributes: {
      token_prices: {
        [usdcMint]: '1.0007905850671878',
        [jupMint]: '0.21',
      },
      h24_price_change_percentage: {
        [usdcMint]: '-0.018956065597713154',
        [jupMint]: '2.4',
      },
    },
  },
};

export const geckoTerminalInfoResponse = {
  data: {
    attributes: {
      name: 'USD Coin',
      symbol: 'USDC',
      image_url: 'https://example.test/usdc.png',
    },
  },
};
