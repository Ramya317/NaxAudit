sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (Controller, ODataModel, Filter, FilterOperator, JSONModel, MessageToast) {
    "use strict";

    // Risk Assessment Details (Level 1): ZNAX_AUDIT_SRV / RiskAssessmentDetailSet
    var RISK = {
        route: "RouteRiskDetail",
        usersRoute: "RouteRiskUsers",
        homeRoute: "RouteView1",
        serviceUrl: "/sap/opu/odata/SAP/ZNAX_AUDIT_SRV/",
        entity: "RiskAssessmentDetailSet"
    };

    // fields that do not exist in the service: always removed from $select / $orderby
    var BLOCKED_FIELDS = ["Seq", "Section"];

    // always requested (the Risk ID link needs it)
    var ALWAYS_SELECT = ["RiskId"];

    var LABELS = {
        RiskId: "Risk ID", RiskDesc: "Risk Description", Module: "Module", Domain: "Domain",
        Criticality: "Criticality", Impact: "Impact", Likelihood: "Likelihood",
        InherentScore: "Inherent Score", ResidualScore: "Residual Score", Status: "Status",
        ActiveUsers: "Active Users", InactiveUsers: "Inactive Users",
        LeftTcode: "Left T-code", RightTcode: "Right T-code", FullName: "Full Name",
        UserStatus: "User Status", LastLogon: "Last Logon",
        LeftRoles: "Left Roles", RightRoles: "Right Roles"
    };

    var WIDTHS = {
        RiskId: 9, LeftTcode: 10, RightTcode: 10, Module: 8, Domain: 18, RiskDesc: 34,
        Criticality: 10, Impact: 8, Likelihood: 10, InherentScore: 10, ResidualScore: 10,
        Status: 9, ActiveUsers: 10, InactiveUsers: 11, FullName: 14, UserStatus: 10,
        LastLogon: 11, LeftRoles: 17, RightRoles: 17
    };

    // Criticality text -> ObjectStatus state
    function levelState(s) {
        s = String(s || "").trim().toLowerCase();

        if (s === "critical") { return "Error"; }
        if (s === "high" || s === "medium") { return "Warning"; }
        if (s === "low") { return "Success"; }
        return "None";
    }

    // Leading property of a SmartTable column (custom columns carry it as a JSON string)
    function columnKey(oColumn) {
        var p = oColumn.data("p13nData");

        if (typeof p === "string") {
            try {
                p = JSON.parse(p);
            } catch (e) {
                p = null;
            }
        }

        return (p && (p.leadingProperty || p.columnKey)) || "";
    }

    // Property names that exist in $metadata for the entity set (null if unknown)
    function validProperties(oModel) {
        try {
            var oMeta = oModel.getMetaModel();
            var oSet = oMeta.getODataEntitySet(RISK.entity);
            var oType = oMeta.getODataEntityType(oSet.entityType);

            return oType.property.map(function (p) {
                return p.name;
            });
        } catch (e) {
            return null;
        }
    }

    return Controller.extend("naxverity.controller.RiskDetail", {

        // used by the Criticality ObjectStatus in the view
        levelState: levelState,

        onInit: function () {

            this.getView().setModel(new JSONModel({
                title: "Risk Assessment Details",
                subtitle: ""
            }), "riskDetailModel");

            this._oModel = new ODataModel(RISK.serviceUrl, { useBatch: false });

            // SmartTable needs the OData model as default model
            this.getView().setModel(this._oModel);
            this._oModel.attachRequestFailed(this._onRequestFailed, this);

            this._bReady = false;
            this._oQuery = null;

            this.getOwnerComponent()
                .getRouter()
                .getRoute(RISK.route)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute(RISK.route)
                .detachPatternMatched(this._onMatched, this);

            if (this._oModel) {
                this._oModel.destroy();
                this._oModel = null;
            }
        },

        // Route matched: the dashboard sends tileKey / itemKey / period / user ... in ?query
        _onMatched: function (oEvent) {

            var q = oEvent.getParameter("arguments")["?query"] || {};

            this._oQuery = q;

            this.getView().getModel("riskDetailModel").setData({
                title: q.title || "Risk Assessment Details",
                subtitle: "Period: " + (q.period || "") +
                    " | User: " + (q.user || "ALL") +
                    " | Company: " + (q.bukrs || "ALL")
            });

            if (this._bReady) {
                this.byId("riskDetailSmartTable").rebindTable(true);
            }
        },

        // SmartTable has read the $metadata
        onInitialise: function () {

            this._bReady = true;

            this._applyColumnLayout();

            if (this._oQuery) {
                this.byId("riskDetailSmartTable").rebindTable(true);
            }
        },

        // header texts + widths (no column is ever hidden here)
        _applyColumnLayout: function () {

            var iWidth = 0;
            var oTable = this.byId("riskDetailTable");

            oTable.getColumns().forEach(function (oColumn) {
                var sKey = columnKey(oColumn);

                if (!sKey) {
                    return;
                }

                var iRem = WIDTHS[sKey] || 11;

                oColumn.setWidth(iRem + "rem");

                if (oColumn.getVisible()) {
                    iWidth += iRem;
                }

                var oHeader = oColumn.getHeader();

                if (LABELS[sKey] && oHeader && oHeader.setText) {
                    oHeader.setText(LABELS[sKey]);
                }
            });

            oTable.setWidth(iWidth >= 80 ? iWidth + "rem" : "100%");
        },

        // GET /RiskAssessmentDetailSet?$filter=...
        onBeforeRebindTable: function (oEvent) {

            var oParams = oEvent.getParameter("bindingParams");
            var q = this._oQuery || {};

            oParams.parameters = oParams.parameters || {};

            // $select: only properties that really exist (Seq / Section are removed)
            if (oParams.parameters.select) {
                var aValid = validProperties(this._oModel);

                var aSelect = String(oParams.parameters.select).split(",").map(function (s) {
                    return s.trim();
                }).filter(function (s) {
                    return s && BLOCKED_FIELDS.indexOf(s) < 0 && (!aValid || aValid.indexOf(s) >= 0);
                });

                ALWAYS_SELECT.forEach(function (s) {
                    if (aSelect.indexOf(s) < 0) {
                        aSelect.push(s);
                    }
                });

                oParams.parameters.select = aSelect.join(",");
            }

            // filters: same as the old working read()
            oParams.filters.push(new Filter("TileKey", FilterOperator.EQ, q.tileKey || ""));

            if (q.itemKey) {
                oParams.filters.push(new Filter("ItemKey", FilterOperator.EQ, q.itemKey));
            }

            oParams.filters.push(new Filter("Period", FilterOperator.EQ, q.period || ""));

            if (q.module) {
                oParams.filters.push(new Filter("Module", FilterOperator.EQ, q.module));
            }

            if (q.domain) {
                oParams.filters.push(new Filter("Domain", FilterOperator.EQ, q.domain));
            }

            oParams.filters.push(new Filter("UserName", FilterOperator.EQ, q.user || "ALL"));

            // company only when a real company was chosen
            if (q.bukrs && q.bukrs !== "ALL") {
                var aProps = validProperties(this._oModel);

                if (aProps && aProps.indexOf("Bukrs") >= 0) {
                    oParams.filters.push(new Filter("Bukrs", FilterOperator.EQ, q.bukrs));
                }
            }

            // $orderby must not contain unknown fields
            if (oParams.sorter && oParams.sorter.length) {
                oParams.sorter = oParams.sorter.filter(function (oSorter) {
                    return BLOCKED_FIELDS.indexOf(oSorter.sPath) < 0;
                });
            }
        },

        _onRequestFailed: function (oEvent) {

            var sUrl = String(oEvent.getParameter("url") || "");

            if (sUrl.indexOf(RISK.entity) < 0) {
                return;
            }

            var oResponse = oEvent.getParameter("response") || {};

            console.error("RiskDetail request failed:", sUrl, oResponse);
            MessageToast.show("Failed to load Risk details (HTTP " + (oResponse.statusCode || "?") + ")");
        },

        // Level 1 -> Level 2: Risk ID click opens the users of that risk
        onRiskIdPress: function (oEvent) {

            var oContext = oEvent.getSource().getBindingContext();
            var sRiskId = oContext && oContext.getProperty("RiskId");
            var q = this._oQuery || {};

            if (!sRiskId) {
                MessageToast.show("Risk ID is not available");
                return;
            }

            this.getOwnerComponent().getRouter().navTo(RISK.usersRoute, {
                "?query": {
                    riskId: sRiskId,
                    tileKey: q.tileKey || "",
                    itemKey: q.itemKey || "",
                    period: q.period || "",
                    user: q.user || "ALL",
                    bukrs: q.bukrs || "ALL",
                    module: q.module || "",
                    domain: q.domain || "",
                    title: "Users for Risk " + sRiskId
                }
            });
        },

        onRiskDetailBack: function () {

            this.getOwnerComponent().getRouter().navTo(RISK.homeRoute, {}, true);
        }

    });

});