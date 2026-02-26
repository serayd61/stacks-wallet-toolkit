'use client';

import React, { useState } from 'react';
import {
  callReadOnly,
  fetchReadOnly,
  buildClarityValue,
  clarityToJSON,
  clarityToString,
  clarityToHex,
  clarityToValue,
  getClarityTypeName,
  getClarityType,
  serializeClarityValue,
  deserializeClarityValue,
  hexToClarityValue,
  isValidStacksAddress,
  buildAssetInfo,
  buildList,
  buildTuple,
  buildSome,
  buildNone,
  buildOk,
  buildErr,
  validateContractCallConfig,
  ClarityType,
  PostConditionMode,
} from '@/lib/transaction-builder';

import {
  uintCV,
  intCV,
  bufferCV,
  stringAsciiCV,
  stringUtf8CV,
  principalCV,
  contractPrincipalCV,
  standardPrincipalCV,
  trueCV,
  falseCV,
  noneCV,
  someCV,
  listCV,
  tupleCV,
  responseOkCV,
  responseErrorCV,
  cvToJSON,
  cvToString,
  cvToHex,
  hexToCV,
  ClarityValue,
} from '@stacks/transactions';

import { getNetworkUrl } from '@/lib/wallet-provider';
import type { NetworkType } from '@/lib/wallet-provider';

interface FunctionArg {
  type: string;
  value: string;
}

interface ContractFunction {
  name: string;
  access: string;
  args: { name: string; type: string }[];
  outputs: string;
}

export default function ContractExplorer() {
  const [network, setNetwork] = useState<NetworkType>('testnet');
  const [contractAddress, setContractAddress] = useState('');
  const [contractName, setContractName] = useState('');
  const [senderAddress, setSenderAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Read-only call
  const [readFunctionName, setReadFunctionName] = useState('');
  const [readArgs, setReadArgs] = useState<FunctionArg[]>([]);
  const [readResult, setReadResult] = useState<string | null>(null);

  // ABI
  const [contractAbi, setContractAbi] = useState<ContractFunction[]>([]);
  const [contractSource, setContractSource] = useState<string | null>(null);

  // Complex value builder
  const [complexResult, setComplexResult] = useState<string | null>(null);

  const addReadArg = () => {
    setReadArgs([...readArgs, { type: 'uint', value: '' }]);
  };

  const updateReadArg = (index: number, field: 'type' | 'value', newValue: string) => {
    const updated = [...readArgs];
    updated[index][field] = newValue;
    setReadArgs(updated);
  };

  const removeReadArg = (index: number) => {
    setReadArgs(readArgs.filter((_, i) => i !== index));
  };

  const parseFunctionArg = (arg: FunctionArg): ClarityValue => {
    switch (arg.type) {
      case 'uint': return uintCV(parseInt(arg.value));
      case 'int': return intCV(parseInt(arg.value));
      case 'bool-true': return trueCV();
      case 'bool-false': return falseCV();
      case 'principal': return principalCV(arg.value);
      case 'standard-principal': return standardPrincipalCV(arg.value);
      case 'contract-principal': {
        const parts = arg.value.split('.');
        return contractPrincipalCV(parts[0], parts[1] || '');
      }
      case 'string-ascii': return stringAsciiCV(arg.value);
      case 'string-utf8': return stringUtf8CV(arg.value);
      case 'buffer': return bufferCV(Buffer.from(arg.value, 'hex'));
      case 'none': return noneCV();
      case 'some-uint': return someCV(uintCV(parseInt(arg.value)));
      case 'ok-uint': return responseOkCV(uintCV(parseInt(arg.value)));
      case 'err-uint': return responseErrorCV(uintCV(parseInt(arg.value)));
      default: return stringAsciiCV(arg.value);
    }
  };

  const handleReadOnlyCall = async () => {
    if (!contractAddress || !contractName || !readFunctionName) {
      setError('Contract address, name, and function name are required');
      return;
    }
    if (!senderAddress) {
      setError('Sender address is required for read-only calls');
      return;
    }
    setLoading(true);
    setError(null);
    setReadResult(null);

    try {
      const functionArgs = readArgs.map(parseFunctionArg);

      const result = await callReadOnly({
        contractAddress,
        contractName,
        functionName: readFunctionName,
        functionArgs,
        senderAddress,
        network,
      });

      const json = cvToJSON(result);
      const str = cvToString(result);
      const hex = cvToHex(result);
      const typeName = getClarityTypeName(getClarityType(result));
      const value = clarityToValue(result);

      setReadResult(
        JSON.stringify(
          {
            type: typeName,
            string: str,
            hex,
            json,
            value,
          },
          null,
          2,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Read-only call failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchReadOnly = async () => {
    if (!contractAddress || !contractName || !readFunctionName) {
      setError('Contract address, name, and function name are required');
      return;
    }
    if (!senderAddress) {
      setError('Sender address is required');
      return;
    }
    setLoading(true);
    setError(null);
    setReadResult(null);

    try {
      const functionArgs = readArgs.map(parseFunctionArg);

      const result = await fetchReadOnly({
        contractAddress,
        contractName,
        functionName: readFunctionName,
        functionArgs,
        senderAddress,
        network,
      });

      const json = clarityToJSON(result);
      const str = clarityToString(result);
      const hex = clarityToHex(result);

      setReadResult(
        JSON.stringify(
          {
            string: str,
            hex,
            json,
          },
          null,
          2,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fetch read-only call failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchAbi = async () => {
    if (!contractAddress || !contractName) {
      setError('Contract address and name are required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const baseUrl = getNetworkUrl(network);
      const response = await fetch(
        `${baseUrl}/v2/contracts/interface/${contractAddress}/${contractName}`,
      );
      const data = await response.json();

      if (data.functions) {
        const functions: ContractFunction[] = data.functions.map(
          (fn: Record<string, unknown>) => ({
            name: fn.name,
            access: fn.access,
            args: (fn.args as Record<string, unknown>[]).map(
              (arg: Record<string, unknown>) => ({
                name: arg.name,
                type: JSON.stringify(arg.type),
              }),
            ),
            outputs: JSON.stringify(fn.outputs),
          }),
        );
        setContractAbi(functions);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch ABI');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchSource = async () => {
    if (!contractAddress || !contractName) {
      setError('Contract address and name are required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const baseUrl = getNetworkUrl(network);
      const response = await fetch(
        `${baseUrl}/v2/contracts/source/${contractAddress}/${contractName}?proof=0`,
      );
      const data = await response.json();
      setContractSource(data.source || 'No source found');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch source');
    } finally {
      setLoading(false);
    }
  };

  const handleBuildComplexCV = () => {
    try {
      // Demonstrate building complex clarity values
      const complexValue = tupleCV({
        sender: standardPrincipalCV(senderAddress || 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM'),
        amount: uintCV(1000000),
        memo: stringAsciiCV('Complex value demo'),
        active: trueCV(),
        data: listCV([uintCV(1), uintCV(2), uintCV(3)]),
        nested: tupleCV({
          name: stringUtf8CV('Test'),
          value: someCV(intCV(-42)),
        }),
        status: responseOkCV(uintCV(200)),
      });

      const json = cvToJSON(complexValue);
      const str = cvToString(complexValue);
      const hex = cvToHex(complexValue);
      const serialized = serializeClarityValue(complexValue);

      // Deserialize back
      const deserialized = deserializeClarityValue(serialized);
      const deserializedStr = clarityToString(deserialized);

      // Build using helper functions
      const listVal = buildList([uintCV(10), uintCV(20)]);
      const tupleVal = buildTuple({ a: uintCV(1), b: stringAsciiCV('hi') });
      const someVal = buildSome(uintCV(42));
      const noneVal = buildNone();
      const okVal = buildOk(uintCV(1));
      const errVal = buildErr(uintCV(0));

      setComplexResult(
        JSON.stringify(
          {
            complexTuple: {
              json,
              string: str,
              hex: hex.substring(0, 80) + '...',
            },
            roundTrip: deserializedStr === str ? 'PASS' : 'FAIL',
            helpers: {
              list: clarityToString(listVal),
              tuple: clarityToString(tupleVal),
              some: clarityToString(someVal),
              none: clarityToString(noneVal),
              ok: clarityToString(okVal),
              err: clarityToString(errVal),
            },
          },
          null,
          2,
        ),
      );
    } catch (err) {
      setComplexResult(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Contract Selection */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Contract Explorer
        </h2>
        <div className="space-y-3">
          <div className="flex gap-2">
            {(['mainnet', 'testnet', 'devnet'] as NetworkType[]).map((net) => (
              <button
                key={net}
                onClick={() => setNetwork(net)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  network === net
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {net}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Contract address"
            value={contractAddress}
            onChange={(e) => setContractAddress(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="text"
            placeholder="Contract name"
            value={contractName}
            onChange={(e) => setContractName(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="text"
            placeholder="Sender address (for read-only calls)"
            value={senderAddress}
            onChange={(e) => setSenderAddress(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <div className="flex gap-2">
            <button
              onClick={handleFetchAbi}
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              Fetch ABI
            </button>
            <button
              onClick={handleFetchSource}
              disabled={loading}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              Fetch Source
            </button>
          </div>
        </div>
      </div>

      {/* Contract ABI */}
      {contractAbi.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Contract Functions ({contractAbi.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-auto">
            {contractAbi.map((fn, i) => (
              <div
                key={i}
                className="bg-zinc-50 dark:bg-zinc-800 rounded-lg p-3 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                onClick={() => {
                  setReadFunctionName(fn.name);
                  setReadArgs(
                    fn.args.map((arg) => ({
                      type: arg.type.includes('uint') ? 'uint' : 'string-ascii',
                      value: '',
                    })),
                  );
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      fn.access === 'read_only'
                        ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                        : fn.access === 'public'
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                          : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-400'
                    }`}
                  >
                    {fn.access}
                  </span>
                  <span className="font-mono text-sm text-zinc-900 dark:text-zinc-100">
                    {fn.name}
                  </span>
                </div>
                {fn.args.length > 0 && (
                  <div className="mt-1 text-xs text-zinc-500">
                    Args: {fn.args.map((a) => `${a.name}: ${a.type}`).join(', ')}
                  </div>
                )}
                <div className="text-xs text-zinc-400 mt-0.5">
                  Returns: {fn.outputs}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Contract Source */}
      {contractSource && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Contract Source
          </h3>
          <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 text-xs font-mono overflow-auto max-h-96">
            {contractSource}
          </pre>
        </div>
      )}

      {/* Read-Only Call */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
          Read-Only Function Call
        </h3>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Function name"
            value={readFunctionName}
            onChange={(e) => setReadFunctionName(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />

          <div className="space-y-2">
            {readArgs.map((arg, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select
                  value={arg.type}
                  onChange={(e) => updateReadArg(i, 'type', e.target.value)}
                  className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm"
                >
                  <option value="uint">uint</option>
                  <option value="int">int</option>
                  <option value="bool-true">true</option>
                  <option value="bool-false">false</option>
                  <option value="principal">principal</option>
                  <option value="standard-principal">standard-principal</option>
                  <option value="contract-principal">contract-principal</option>
                  <option value="string-ascii">string-ascii</option>
                  <option value="string-utf8">string-utf8</option>
                  <option value="buffer">buffer</option>
                  <option value="none">none</option>
                  <option value="some-uint">some(uint)</option>
                  <option value="ok-uint">ok(uint)</option>
                  <option value="err-uint">err(uint)</option>
                </select>
                <input
                  type="text"
                  placeholder="Value"
                  value={arg.value}
                  onChange={(e) => updateReadArg(i, 'value', e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm"
                />
                <button
                  onClick={() => removeReadArg(i)}
                  className="px-3 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition-colors"
                >
                  X
                </button>
              </div>
            ))}
            <button
              onClick={addReadArg}
              className="px-4 py-1.5 bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg text-sm hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors"
            >
              + Add Argument
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleReadOnlyCall}
              disabled={loading}
              className="px-6 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Calling...' : 'Call Read-Only'}
            </button>
            <button
              onClick={handleFetchReadOnly}
              disabled={loading}
              className="px-6 py-2 bg-teal-600 text-white rounded-lg font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              Fetch Read-Only
            </button>
          </div>

          {readResult && (
            <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 text-xs font-mono break-all overflow-auto max-h-64">
              {readResult}
            </pre>
          )}
        </div>
      </div>

      {/* Complex Value Builder */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
          Complex Clarity Value Builder
        </h3>
        <p className="text-sm text-zinc-500 mb-3">
          Build and test complex nested Clarity values with serialization round-trip.
        </p>
        <button
          onClick={handleBuildComplexCV}
          className="px-6 py-2 bg-violet-600 text-white rounded-lg font-medium hover:bg-violet-700 transition-colors"
        >
          Build Complex Value
        </button>
        {complexResult && (
          <pre className="mt-3 bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 text-xs font-mono break-all overflow-auto max-h-64">
            {complexResult}
          </pre>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}
    </div>
  );
}
