import React, { useState, useEffect, useContext } from "react";
import * as api from "../../Services/apiService";
import { Link } from "react-router-dom";
import Account from "../../Objects/Account";

export function AccountList() {
  const [accountList, setAccountList] = useState<Account[]>();
  useEffect(() => {
    const fetchData = async () => {
      const data2 = await api.getAccounts();
      console.log(data2);
      setAccountList(data2);
    };
    fetchData();
  }, []);

  return (
    <>
      <div className="pt-page-toolbar">
        <h2 className="pt-page-toolbar__title">Accounts</h2>
        <div className="pt-page-toolbar__actions">
          <Link to="/AccountEdit" className="pt-btn pt-btn--primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add New Account
          </Link>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>AccountId</th>
            <th>Name</th>
            <th>Pillow</th>
            <th>Type</th>
            <th>Number</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {accountList?.map((x) => (
            <tr key={x.accountId}>
              <td>{x.accountId}</td>
              <td>{x.name}</td>
              <td>{x.pillow}</td>
              <td>{x.type}</td>
              <td>{x.number}</td>
              <td>
                {" "}
                <Link
                  to={{
                    pathname: "/AccountEdit",
                    search: "?accountId=" + x.accountId,
                  }}
                >
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
