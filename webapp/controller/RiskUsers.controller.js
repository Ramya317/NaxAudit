sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/Column",
    "sap/m/ColumnListItem",
    "sap/m/Text",
    "sap/m/ObjectStatus",
    "sap/m/MessageToast"
], function (Controller, ODataModel, Filter, FilterOperator, JSONModel,
             Column, ColumnListItem, Text, ObjectStatus, MessageToast) {
    "use strict";

    var SERVICE_URL = "/sap/opu/odata/SAP/ZNAX_AUDIT_SRV/";
    var DETAIL_ENTITY = "/RiskAssessmentDetailSet";
    var HIDDEN_FIELDS = new Set(["__metadata", "TileKey", "ItemKey", "Section", "Seq", "Period", "User", "UserName"]);
    var LABELS = {
        RiskId: "Risk ID", LeftTcode: "Left T-code", RightTcode: "Right T-code",
        Module: "Module", Domain: "Domain", RiskDesc: "Risk Description",
        Criticality: "Criticality", Impact: "Impact", Likelihood: "Likelihood",
        InherentScore: "Inherent Score", ResidualScore: "Residual Score",
        ActiveUsers: "Active Users", InactiveUsers: "Inactive Users",
        FullName: "Full Name", UserStatus: "User Status", LastLogon: "Last Logon",
        LeftRoles: "Left Roles", RightRoles: "Right Roles"
    };
    var WIDTHS = { RiskId: 8, LeftTcode: 10, RightTcode: 10, Module: 8, Domain: 15,
        RiskDesc: 30, Criticality: 10, Impact: 8, Likelihood: 10, InherentScore: 10,
        ResidualScore: 10, ActiveUsers: 10, InactiveUsers: 11, FullName: 16,
        UserStatus: 11, LastLogon: 13, LeftRoles: 22, RightRoles: 22 };

    function valueText(v) {
        if (v === undefined || v === null) { return ""; }
        if (v instanceof Date) { return v.toLocaleDateString(); }
        return String(v).replace(/^(-?\d+)\.0+$/, "$1").trim();
    }
    function labelFor(s) {
        return LABELS[s] || s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
    }
    function prepareRows(aRows) {
        var aKeys = [];
        (aRows || []).forEach(function (r) {
            Object.keys(r).forEach(function (k) {
                var v = r[k];
                if (!HIDDEN_FIELDS.has(k) && !(v && typeof v === "object") && aKeys.indexOf(k) < 0) { aKeys.push(k); }
            });
        });
        aKeys = aKeys.filter(function (k) { return (aRows || []).some(function (r) { return valueText(r[k]) !== ""; }); });
        var iWidth = 0;
        var aColumns = aKeys.map(function (k) {
            var w = WIDTHS[k] || 12; iWidth += w;
            return { key: k, label: labelFor(k), width: w + "rem" };
        });
        return { keys: aKeys, columns: aColumns, width: iWidth >= 80 ? iWidth + "rem" : "100%",
            rows: (aRows || []).map(function (r) {
                var o = {}; aKeys.forEach(function (k) { o[k] = valueText(r[k]); }); return o;
            }) };
    }

    return Controller.extend("naxverity.controller.RiskUsers", {
        onInit: function () {
            this.getView().setModel(new JSONModel({ title: "Risk Users", subtitle: "", count: 0, rows: [] }), "riskUsersModel");
            this._oRiskModel = new ODataModel(SERVICE_URL, { useBatch: false });
            this.getOwnerComponent().getRouter().getRoute("RouteRiskUsers").attachPatternMatched(this._onRouteMatched, this);
        },
        _onRouteMatched: function (oEvent) {
            this._loadUsers(oEvent.getParameter("arguments")["?query"] || {});
        },
        _loadUsers: function (q) {
            var sRiskId = q.riskId || "";
            var sTileKey = q.tileKey || "";
            var sItemKey = q.itemKey || "";
            var sPeriod = q.period || "";
            var sUser = q.user || "ALL";
            var oTable = this.byId("riskUsersTable");
            var oContent = this.byId("riskUsersContent");
            var iRequest = this._iRequest = (this._iRequest || 0) + 1;
            this._aKeys = [];
            this.byId("riskUsersSearch").setValue("");
            oTable.unbindItems(); oTable.destroyColumns(); oTable.setNoDataText("Loading users...");
            this.getView().getModel("riskUsersModel").setData({
                title: q.title || ("Users for Risk " + sRiskId),
                subtitle: "Risk ID: " + sRiskId + " | Period: " + sPeriod + " | User: " + sUser,
                count: 0, rows: []
            });
            oContent.setBusy(true);

            var aFilters = [
                new Filter("TileKey", FilterOperator.EQ, sTileKey),
                new Filter("Period", FilterOperator.EQ, sPeriod),
                new Filter("UserName", FilterOperator.EQ, sUser),
                new Filter("RiskId", FilterOperator.EQ, sRiskId)
            ];
            if (sItemKey) { aFilters.push(new Filter("ItemKey", FilterOperator.EQ, sItemKey)); }
            if (q.module) { aFilters.push(new Filter("Module", FilterOperator.EQ, q.module)); }
            if (q.domain) { aFilters.push(new Filter("Domain", FilterOperator.EQ, q.domain)); }

            this._oRiskModel.read(DETAIL_ENTITY, {
                filters: aFilters,
                success: function (oData) {
                    if (iRequest !== this._iRequest) { return; }
                    var aRows = (oData && oData.results) || [];
                    aRows.sort(function (a, b) { return (Number(a.Seq) || 0) - (Number(b.Seq) || 0); });
                    oContent.setBusy(false);
                    this._fillUsers(aRows);
                }.bind(this),
                error: function (oError) {
                    if (iRequest !== this._iRequest) { return; }
                    oContent.setBusy(false);
                    oTable.setNoDataText("Failed to load user details (HTTP " + (oError.statusCode || "?") + ")");
                    MessageToast.show("Failed to load risk users (HTTP " + (oError.statusCode || "?") + ")");
                }.bind(this)
            });
        },
        _fillUsers: function (aRows) {
            var oTable = this.byId("riskUsersTable");
            var oModel = this.getView().getModel("riskUsersModel");
            var oData = prepareRows(aRows);
            this._aKeys = oData.keys;
            oTable.setNoDataText("No user records returned for this risk");
            oTable.setWidth(oData.width);
            oData.columns.forEach(function (c) {
                oTable.addColumn(new Column({ width: c.width, header: new Text({ text: c.label }) }));
            });
            oModel.setProperty("/count", oData.rows.length);
            oModel.setProperty("/rows", oData.rows);
            oTable.bindItems({
                path: "riskUsersModel>/rows",
                template: new ColumnListItem({ type: "Inactive", cells: oData.columns.map(function (c) {
                    var p = "{riskUsersModel>" + c.key + "}";
                    if (c.key === "Criticality") { return new ObjectStatus({ text: p, state: "Error" }); }
                    if (c.key === "UserStatus") { return new ObjectStatus({ text: p, state: "{= ${riskUsersModel>UserStatus} === 'Active' ? 'Success' : 'Warning' }" }); }
                    return new Text({ text: p });
                }) })
            });
        },
        onRiskUsersSearch: function (oEvent) {
            var s = oEvent.getParameter("newValue");
            if (s === undefined) { s = oEvent.getParameter("query"); }
            var b = this.byId("riskUsersTable").getBinding("items");
            if (!b) { return; }
            if (!s || !this._aKeys.length) { b.filter([]); return; }
            b.filter([new Filter({ filters: this._aKeys.map(function (k) { return new Filter(k, FilterOperator.Contains, s); }), and: false })]);
        },
        onRiskUsersUpdated: function () {
            var b = this.byId("riskUsersTable").getBinding("items");
            this.getView().getModel("riskUsersModel").setProperty("/count", b ? b.getLength() : 0);
        }
    });
});
