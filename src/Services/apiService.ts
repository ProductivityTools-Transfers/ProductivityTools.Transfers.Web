import axios from "axios";
import { config } from "../Config";
import Account from "../Objects/Account";
import Transfer from "../Objects/Transfer";
import { auth } from "../Session/firebase";
import statusService from "./statusService";

async function echo() {
  const opId = statusService.start("Checking API echo...");
  try {
    const response = await axios.get(`${config.pathBase}/Transfer/echo?name=pawel`);
    statusService.success(opId, "API echo OK");
    return response.data;
  } catch (error: any) {
    statusService.error(opId, `Echo failed: ${error?.message || "Unknown error"}`);
    throw error;
  }
}

async function getDebugServerName(): Promise<string | null> {
  try {
    const response = await axios.get(`${config.pathBase}/api/Debug/ServerName`);
    if (typeof response.data === "string") {
      return response.data.trim() || null;
    }
    return response.data ? String(response.data).trim() : null;
  } catch (error) {
    console.warn("Failed to fetch debug server name:", error);
    return null;
  }
}

async function getAuthHeader() {
  if (auth.authStateReady) {
    await auth.authStateReady();
  }
  const user = auth.currentUser;
  if (user) {
    const idToken = await user.getIdToken();
    return {
      headers: { Authorization: `Bearer ${idToken}` },
    };
  }
  const token = localStorage.getItem("token");
  if (token) {
    return {
      headers: { Authorization: `Bearer ${token}` },
    };
  }
  return undefined;
}

async function callAuthorizedEndpoint(label: string, call: any) {
  const header = await getAuthHeader();
  if (header) {
    const opId = statusService.start(label);
    try {
      const result = await call(header);
      statusService.success(opId, `${label} — OK`);
      return result;
    } catch (error: any) {
      console.log(error);
      statusService.error(opId, `${label} failed: ${error?.message || "Unknown error"}`);
    }
  } else {
    console.log("User not authenticated");
    statusService.warn(`${label} skipped (not authenticated)`);
  }
}

async function getTransfers(item: number | null) {
  let call = async (header: any) => {
    const data = { transferId: item };
    const response = await axios.post(`${config.pathBase}/Transfer/TransferList`, data, header);
    return response.data;
  };
  return callAuthorizedEndpoint(
    item == null ? "Loading transfers" : `Loading child transfers (#${item})`,
    call
  );
}

async function getTransfer(item: number) {
  let call = async (header: any) => {
    const data = { transferId: item };
    const response = await axios.post(`${config.pathBase}/Transfer/TransferItem`, data, header);
    return response.data;
  };
  return callAuthorizedEndpoint(`Loading transfer #${item}`, call);
}

async function addTransfer(transfer: Transfer) {
  let call = async (header: any) => {
    const response = await axios.post(`${config.pathBase}/Transfer/TransferEdit`, transfer, header);
    return response.data;
  };
  return callAuthorizedEndpoint("Saving transfer", call);
}

async function transferDelete(item: number) {
  let call = async (header: any) => {
    const data = { transferId: item };
    const response = await axios.post(`${config.pathBase}/Transfer/TransferDelete`, data, header);
    return response.data;
  };
  return callAuthorizedEndpoint(`Deleting transfer #${item}`, call);
}

async function getAccounts() {
  const opId = statusService.start("Loading accounts");
  try {
    const data = { Name: "Proxy" };
    const response = await axios.post(`${config.pathBase}/Account/AccountList`, data);
    statusService.success(opId, "Loading accounts — OK");
    return response.data;
  } catch (error: any) {
    statusService.error(opId, `Loading accounts failed: ${error?.message || "Unknown error"}`);
    throw error;
  }
}

async function getAccount(item: number) {
  let call = async (header: any) => {
    const data = { accountId: item };
    const response = await axios.post(`${config.pathBase}/Account/AccountItem`, data, header);
    return response.data;
  };
  return callAuthorizedEndpoint(`Loading account #${item}`, call);
}

async function addAccount(account: Account) {
  const opId = statusService.start("Saving account");
  try {
    const response = await axios.post(`${config.pathBase}/Account/AccountEdit`, account);
    statusService.success(opId, "Saving account — OK");
    return response.data;
  } catch (error: any) {
    statusService.error(opId, `Saving account failed: ${error?.message || "Unknown error"}`);
    throw error;
  }
}

async function getTransfersHistory() {
  let call = async (header: any) => {
    const response = await axios.post(`${config.pathBase}/TransferHistory/List`, {}, header);
    return response.data;
  };
  return callAuthorizedEndpoint("Loading transfer history", call);
}

async function addTransferHistorySnapshot() {
  let call = async (header: any) => {
    const response = await axios.post(`${config.pathBase}/TransferHistory/AddSnapshot`, {}, header);
    return response.data;
  };
  return callAuthorizedEndpoint("Generating history snapshot", call);
}

export {
  getTransfers,
  getTransfer,
  addTransfer,
  transferDelete,
  getAccounts,
  getAccount,
  addAccount,
  getTransfersHistory,
  addTransferHistorySnapshot,
  echo,
  getDebugServerName,
};
