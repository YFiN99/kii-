import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { Wallet, ArrowDownCircle, ArrowUpCircle, Info, RefreshCw, ExternalLink, ShieldCheck, Coins, Twitter, Github } from 'lucide-react';

// ALAMAT KONTRAK TERBARU ANDA
const VAULT_ADDR = "0x97bAf152E61A5E504f846d2FFF814C5BEb67D1f0";
const TOKEN_ADDR = "0xaC7880e433348915068323220176b39bC0B92F10"; 

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",  
  "function balanceOf(address account) view returns (uint256)",  
  "function allowance(address owner, address spender) view returns (uint256)",
  "function mintFaucet() public"
];

const VAULT_ABI = [
  "function deposit(uint256 assets, address receiver) returns (uint256)",  
  "function redeem(uint256 shares, address receiver, address owner) returns (uint256)",  
  "function totalAssets() view returns (uint256)",  
  "function balanceOf(address account) view returns (uint256)",  
  "function convertToAssets(uint256 shares) view returns (uint256)"
];

function App() {
  const [account, setAccount] = useState(null);
  const [balances, setBalances] = useState({ token: '0', shares: '0', tvl: '0', valueInToken: '0' });
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('deposit');
  const [status, setStatus] = useState('');

  const fetchBalances = useCallback(async (addr) => {
    if (!addr || !window.ethereum) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const vault = new ethers.Contract(VAULT_ADDR, VAULT_ABI, provider);
      const token = new ethers.Contract(TOKEN_ADDR, ERC20_ABI, provider);
      
      const [tvl, shares, bal] = await Promise.all([
        vault.totalAssets().catch(() => 0n),
        vault.balanceOf(addr).catch(() => 0n),
        token.balanceOf(addr).catch(() => 0n)
      ]);

      let val = 0n;
      if (shares > 0n) {
        val = await vault.convertToAssets(shares).catch(() => shares);
      }

      setBalances({
        tvl: ethers.formatEther(tvl),
        shares: ethers.formatEther(shares),
        token: ethers.formatEther(bal),
        valueInToken: ethers.formatEther(val)
      });
    } catch (err) { console.warn("Syncing..."); }
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) return alert("Install MetaMask");
    const provider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await provider.send("eth_requestAccounts", []);
    setAccount(accounts[0]);
    fetchBalances(accounts[0]);
  };

  const handleFaucet = async () => {
    if (!account) return alert("Connect Wallet First");
    setLoading(true);
    setStatus('Minting 1000 mDAI...');
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const token = new ethers.Contract(TOKEN_ADDR, ERC20_ABI, signer);
      const tx = await token.mintFaucet();
      await tx.wait();
      setStatus('Success! 1000 mDAI Received! 🎉');
      fetchBalances(account);
    } catch (err) { setStatus('Faucet Failed ❌'); }
    setLoading(false);
    setTimeout(() => setStatus(''), 4000);
  };

  useEffect(() => {
    if (account) {
      const interval = setInterval(() => fetchBalances(account), 5000);
      return () => clearInterval(interval);
    }
  }, [account, fetchBalances]);

  const handleTransaction = async () => {
    if (!amount || !account) return;
    setLoading(true);
    setStatus('Processing Transaction...');
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const vault = new ethers.Contract(VAULT_ADDR, VAULT_ABI, signer);
      const token = new ethers.Contract(TOKEN_ADDR, ERC20_ABI, signer);
      const parsedAmount = ethers.parseEther(amount);

      if (tab === 'deposit') {
        const allowance = await token.allowance(account, VAULT_ADDR);
        if (allowance < parsedAmount) {
          setStatus('Approving Vault...');
          await (await token.approve(VAULT_ADDR, ethers.MaxUint256)).wait();
        }
        setStatus('Depositing to Ocean...');
        await (await vault.deposit(parsedAmount, account)).wait();
      } else {
        setStatus('Withdrawing from Ocean...');
        await (await vault.redeem(parsedAmount, account, account)).wait();
      }
      setStatus('Success! 🎉');
      setAmount('');
      fetchBalances(account);
    } catch (err) { setStatus('Transaction Failed ❌'); }
    setLoading(false);
    setTimeout(() => setStatus(''), 5000);
  };

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center p-4 font-sans text-white overflow-x-hidden">
      {/* BACKGROUND IMAGE */}
      <div 
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url('https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1920&q=80')` }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[4px]"></div>
      </div>

      <div className="relative z-10 w-full max-w-md flex flex-col gap-6">
        
        {/* HEADER & WALLET */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="w-16 h-16 bg-blue-500/20 backdrop-blur-lg rounded-3xl flex items-center justify-center border border-white/30 shadow-[0_0_20px_rgba(59,130,246,0.5)]">
            <ShieldCheck size={32} className="text-blue-300" />
          </div>
          <h1 className="text-4xl font-black tracking-tighter drop-shadow-lg italic">KII OCEAN VAULT</h1>
          <p className="text-[10px] tracking-[0.3em] font-bold text-blue-200 uppercase opacity-70">Yield Optimizer v2</p>
          
          <button onClick={connectWallet} className="mt-2 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 px-6 py-2 rounded-full text-xs font-black transition-all active:scale-95 flex items-center gap-2 tracking-widest uppercase">
            <div className={`w-2 h-2 rounded-full ${account ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`}></div>
            {account ? `${account.slice(0, 6)}...${account.slice(-4)}` : "Connect Wallet"}
          </button>
        </div>

        {/* STATS ROW */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 text-center shadow-xl">
            <p className="text-[10px] uppercase font-black text-blue-300 tracking-[0.2em] mb-1">Total Assets</p>
            <h2 className="text-2xl font-black italic">{parseFloat(balances.tvl).toFixed(2)}</h2>
          </div>
          <div className="bg-blue-600/20 backdrop-blur-xl border border-blue-400/30 rounded-3xl p-5 text-center shadow-xl ring-1 ring-blue-400/20">
            <p className="text-[10px] uppercase font-black text-blue-300 tracking-[0.2em] mb-1">Your Value</p>
            <h2 className="text-2xl font-black italic text-blue-100">{parseFloat(balances.valueInToken).toFixed(2)}</h2>
          </div>
        </div>

        {/* MAIN CARD */}
        <div className="bg-white/10 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] shadow-2xl p-7 relative">
          <div className="flex p-1.5 bg-black/30 rounded-2xl mb-8">
            <button onClick={() => setTab('deposit')} className={`flex-1 py-3 rounded-xl font-black text-xs transition-all ${tab === 'deposit' ? 'bg-blue-600 shadow-lg' : 'text-white/40 hover:text-white'}`}>DEPOSIT</button>
            <button onClick={() => setTab('withdraw')} className={`flex-1 py-3 rounded-xl font-black text-xs transition-all ${tab === 'withdraw' ? 'bg-blue-600 shadow-lg' : 'text-white/40 hover:text-white'}`}>WITHDRAW</button>
          </div>

          <div className="flex justify-between items-center mb-3 px-2">
            <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">{tab === 'deposit' ? 'Wallet Balance' : 'Shares Balance'}</span>
            <span className="text-xs font-black text-blue-300">{tab === 'deposit' ? Number(balances.token).toFixed(2) : Number(balances.shares).toFixed(2)}</span>
          </div>

          <div className="relative mb-8">
            <input 
              type="number" 
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00" 
              className="w-full bg-black/40 border border-white/5 focus:border-blue-500 rounded-[1.5rem] p-6 text-4xl font-black outline-none transition-all placeholder:text-white/5 text-center"
            />
            <button 
              onClick={() => setAmount(tab === 'deposit' ? balances.token : balances.shares)}
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-blue-500/20 hover:bg-blue-500 px-3 py-1.5 rounded-xl text-[10px] font-black transition-all"
            >MAX</button>
          </div>

          <button 
            disabled={loading || !account || !amount}
            onClick={handleTransaction}
            className={`w-full py-5 rounded-[1.5rem] font-black text-lg flex items-center justify-center gap-3 transition-all active:scale-95 shadow-2xl ${loading || !account || !amount ? 'bg-white/5 text-white/10' : 'bg-gradient-to-r from-blue-700 to-blue-500 hover:from-blue-600 hover:to-blue-400'}`}
          >
            {loading ? <RefreshCw className="animate-spin" /> : tab === 'deposit' ? <ArrowDownCircle /> : <ArrowUpCircle />}
            {loading ? "PROCESSING..." : tab === 'deposit' ? "DEPOSIT NOW" : "WITHDRAW NOW"}
          </button>

          <button 
            onClick={handleFaucet}
            disabled={loading || !account}
            className="mt-6 w-full flex items-center justify-center gap-2 text-[10px] font-black text-blue-400 hover:text-white transition-all border border-blue-400/20 py-2 rounded-full bg-blue-400/5"
          >
            <Coins size={14} /> GET FREE 1,000 mDAI (TESTNET)
          </button>

          {status && (
            <div className="absolute inset-x-0 -bottom-10 text-center text-[10px] font-black tracking-[0.3em] animate-pulse text-blue-300 uppercase italic">{status}</div>
          )}
        </div>

        {/* FOOTER & SOCIALS */}
        <div className="flex flex-col items-center gap-6 mt-8">
          <div className="flex items-center gap-6">
             <a href="https://x.com/maxi_dak" target="_blank" rel="noreferrer" className="bg-white/5 p-3 rounded-full hover:bg-blue-500 hover:scale-110 transition-all border border-white/10">
                <Twitter size={18} className="text-blue-200" />
             </a>
             <a href="https://github.com/YFiN99" target="_blank" rel="noreferrer" className="bg-white/5 p-3 rounded-full hover:bg-gray-700 hover:scale-110 transition-all border border-white/10">
                <Github size={18} className="text-blue-200" />
             </a>
          </div>

          <div className="flex flex-col items-center gap-3 opacity-40">
            <div className="flex items-center gap-2 text-[10px] font-black tracking-widest uppercase">
              <Info size={14} />
              ERC-4626 Ocean Standard
            </div>
            <div className="flex gap-4">
              <a href={`https://explorer.uno.sentry.testnet.v3.kiivalidator.com/address/${VAULT_ADDR}`} target="_blank" rel="noreferrer" className="text-[9px] font-black border-b border-white/20 pb-1 hover:text-white transition-all uppercase tracking-widest">
                Vault
              </a>
              <a href={`https://explorer.uno.sentry.testnet.v3.kiivalidator.com/address/${TOKEN_ADDR}`} target="_blank" rel="noreferrer" className="text-[9px] font-black border-b border-white/20 pb-1 hover:text-white transition-all uppercase tracking-widest">
                Token
              </a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;