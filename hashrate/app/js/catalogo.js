/* As principais moedas que a versão web conhece. `gecko` é o código na CoinGecko, `paprika` na CoinPaprika
   (reserva de preço) e `coinbase` diz se há par em dólar na Coinbase (reserva de histórico).
   Nenhum desses códigos é pessoal: são os mesmos para todo mundo. */
const lista = [
  // ticker, nome, gecko, paprika, coinbase, apelidos que o campo de escrever também entende, separados por vírgula
  ['BTC', 'Bitcoin', 'bitcoin', 'btc-bitcoin', true, 'bitcoin'],
  ['ETH', 'Ethereum', 'ethereum', 'eth-ethereum', true, 'ethereum,ether'],
  ['USDT', 'Tether', 'tether', 'usdt-tether', true, 'tether'],
  ['BNB', 'BNB', 'binancecoin', 'bnb-binance-coin', false, 'binance'],
  ['XRP', 'XRP', 'ripple', 'xrp-xrp', true, 'ripple'],
  ['SOL', 'Solana', 'solana', 'sol-solana', true, 'solana'],
  ['USDC', 'USDC', 'usd-coin', 'usdc-usd-coin', false, 'usdc'],
  ['TRX', 'TRON', 'tron', 'trx-tron', false, 'tron'],
  ['HYPE', 'Hyperliquid', 'hyperliquid', 'hype-hyperliquid', true, 'hyperliquid'],
  ['ZEC', 'Zcash', 'zcash', 'zec-zcash', true, 'zcash'],
  ['XMR', 'Monero', 'monero', 'xmr-monero', false, 'monero'],
  ['DOGE', 'Dogecoin', 'dogecoin', 'doge-dogecoin', true, 'dogecoin,doge'],
  ['LINK', 'Chainlink', 'chainlink', 'link-chainlink', true, 'chainlink'],
  ['ADA', 'Cardano', 'cardano', 'ada-cardano', true, 'cardano'],
  ['XLM', 'Stellar', 'stellar', 'xlm-stellar', true, 'stellar'],
  ['BCH', 'Bitcoin Cash', 'bitcoin-cash', 'bch-bitcoin-cash', true, 'bitcoin cash'],
  ['LTC', 'Litecoin', 'litecoin', 'ltc-litecoin', true, 'litecoin'],
  ['NEAR', 'NEAR Protocol', 'near', 'near-near-protocol', true, 'near'],
  ['UNI', 'Uniswap', 'uniswap', 'uni-uniswap', true, 'uniswap'],
  ['AVAX', 'Avalanche', 'avalanche-2', 'avax-avalanche', true, 'avalanche'],
  ['SUI', 'Sui', 'sui', 'sui-sui', true, 'sui'],
  ['TAO', 'Bittensor', 'bittensor', 'tao-bittensor', true, 'bittensor'],
  ['HBAR', 'Hedera', 'hedera-hashgraph', 'hbar-hedera-hashgraph', true, 'hedera'],
  ['SHIB', 'Shiba Inu', 'shiba-inu', 'shib-shiba-inu', true, 'shiba,shiba inu'],
  ['PEPE', 'Pepe', 'pepe', 'pepe-pepe', true, 'pepe'],
  ['AAVE', 'Aave', 'aave', 'aave-new', true, 'aave'],
  ['KAS', 'Kaspa', 'kaspa', 'kas-kaspa', false, 'kaspa'],
  ['RENDER', 'Render', 'render-token', 'rndr-render-token', true, 'render,rndr'],
  ['DOT', 'Polkadot', 'polkadot', 'dot-polkadot', true, 'polkadot'],
  ['ETC', 'Ethereum Classic', 'ethereum-classic', 'etc-ethereum-classic', true, 'ethereum classic'],
  ['ATOM', 'Cosmos', 'cosmos', 'atom-cosmos', true, 'cosmos'],
  ['ARB', 'Arbitrum', 'arbitrum', 'arb-arbitrum', true, 'arbitrum'],
  ['OP', 'Optimism', 'optimism', 'op-optimism', true, 'optimism'],
  ['APT', 'Aptos', 'aptos', 'apt-aptos', true, 'aptos'],
  ['ICP', 'Internet Computer', 'internet-computer', 'icp-internet-computer', true, 'internet computer'],
  ['FIL', 'Filecoin', 'filecoin', 'fil-filecoin', true, 'filecoin'],
  ['ALGO', 'Algorand', 'algorand', 'algo-algorand', true, 'algorand']
];

export const moedas = lista.map(([id, nome, gecko, paprika, coinbase, apelidos], i) => ({ id, nome, gecko, paprika, coinbase, apelidos: apelidos.split(',').filter(Boolean), ordem: i }));
export const moeda = id => moedas.find(m => m.id === id) || null;
export const principais = moedas.slice(0, 12).map(m => m.id);
export const geckoIds = moedas.map(m => m.gecko);
