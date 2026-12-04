import React, { useState, useEffect } from "react";
import * as api from "../../Services/apiService";
import Account from "../../Objects/Account";
import { ACCOUNT_TYPES } from "../../Objects/AccountTypes";
import { useNavigate } from "react-router-dom";
import useQuery from "../../Tools/NavigationExtensions";

export function AccountEdit() {
  let navigate = useNavigate();
  let query = useQuery();

  const [account, setAccount] = useState<Account>({
    accountId: null,
    name: "emepty",
    pillow: 0,
    type: null,
    number: null,
    transfers: null,
  });

  useEffect(() => {
    const fetchAccount = async () => {
      const data2 = await api.getAccount(Number(query.get("accountId")));
      console.log(data2);
      setAccount(data2 as Account);
    };
    if (query.get("accountId") != "") {
      fetchAccount();
    }
  }, []);

  const changeState = (e: any) => {
    console.log(e);
    setAccount({ ...account, [e.target.name]: e.target.value } as Account);
  };

  const add = async () => {
    console.log("add account");
    if (account != null) {
      var data = await api.addAccount(account);
      console.log(data);
      navigate("/AccountList");
    }
  };
  return (
    <div>
      Name: <input name="name" value={account?.name || ""} onChange={changeState}></input>
      <br />
      Pillow: <input name="pillow" value={account?.pillow || ""} onChange={changeState}></input>
      <br />
      Type:{" "}
      <select name="type" value={account?.type || ""} onChange={changeState}>
        <option value="">— Select type —</option>
        {ACCOUNT_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
        {account?.type && !ACCOUNT_TYPES.includes(account.type as any) && (
          <option value={account.type}>{account.type}</option>
        )}
      </select>
      <br />
      Number: <input name="number" value={account?.number || ""} onChange={changeState}></input>
      <br />
      <br />
      <button onClick={add}>Add</button>
    </div>
  );
}
