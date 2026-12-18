sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (Controller, ODataModel, Filter, FilterOperator, JSONModel, MessageToast) {
    "use strict";

    // Risk Users (Level 2): ZNAX_AUDIT_SRV / RiskAssessmentDetailSet
    var USERS = {
        route: "RouteRiskUsers",
        serviceUrl: "/sap/opu/odata/SAP/ZNAX_AUDIT_SRV/",
        entity: "RiskAssessmentDetailSet"
    };

    // fields that do not exist in the service: always removed from $select / $orderby
    var BLOCKED_FIELDS = ["Seq", "Section"];

    // always requested
    var ALWAYS_SELECT = ["RiskId", "UserName"];

    var LABELS = {
        RiskId: "Risk ID", RiskDesc: "Risk Description", Module: "Module", Domain: "Domain",
        Criticality: "Criticality", Impact: "Impact", Likelihood: "Likelihood",
        InherentScore: "Inherent Score", ResidualScore: "Residual Score", Status: "Status",
        ActiveUsers: "Active Users", InactiveUsers: "Inactive Users", UserName: "User ID",
        FullName: "Full Name", UserStatus: "User Status", LastLogon: "Last Logon",
        LeftTcode: "Left T-code", RightTcode: "Right T-code",
        LeftRoles: "Left Roles", RightRoles: "Right Roles"
    };

    var WIDTHS = {
        RiskId: 9, LeftTcode: 10, RightTcode: 10, Module: 8, Domain: 18, RiskDesc: 34,
        Criticality: 10, Impact: 8, Likelihood: 10, InherentScore: 10, ResidualScore: 10,
        Status: 9, ActiveUsers: 10, InactiveUsers: 11, UserName: 12, FullName: 16,
        UserStatus: 11, LastLogon: 13, LeftRoles: 22, RightRoles: 22
    };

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
            var oSet = oMeta.getODataEntitySet(USERS.entity);
            var oType = oMeta.getODataEntityType(oSet.entityType);

            return oType.property.map(function (p) {
                return p.name;
            });
        } catch (e) {
            return null;
        }
    }

    return Controller.extend("naxverity.controller.RiskUsers", {

        onInit: function () {

            this.getView().setModel(new JSONModel({
                title: "Risk Users",
                subtitle: ""
            }), "riskUsersModel");

            this._oModel = new ODataModel(USERS.serviceUrl, { useBatch: false });

            // SmartTable needs the OData model as default model
            this.getView().setModel(this._oModel);
            this._oModel.attachRequestFailed(this._onRequestFailed, this);

            this._bReady = false;
            this._oQuery = null;

            this.getOwnerComponent()
                .getRouter()
                .getRoute(USERS.route)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute(USERS.route)
                .detachPatternMatched(this._onMatched, this);

            if (this._oModel) {
                this._oModel.destroy();
                this._oModel = null;
            }
        },

        // Route matched: Level 1 sends riskId / tileKey / period / user ... in ?query
        _onMatched: function (oEvent) {

            var q = oEvent.getParameter("arguments")["?query"] || {};

            this._oQuery = q;

            this.getView().getModel("riskUsersModel").setData({
                title: q.title || ("Users for Risk " + (q.riskId || "")),
                subtitle: "Risk ID: " + (q.riskId || "") +
                    " | Period: " + (q.period || "") +
                    " | User: " + (q.user || "ALL")
            });

            if (this._bReady) {
                this.byId("riskUsersSmartTable").rebindTable(true);
            }
        },

        // SmartTable has read the $metadata
        onInitialise: function () {

            this._bReady = true;

            this._applyColumnLayout();

            if (this._oQuery) {
                this.byId("riskUsersSmartTable").rebindTable(true);
            }
        },

        // header texts + widths (no column is ever hidden here)
        _applyColumnLayout: function () {

            var iWidth = 0;
            var oTable = this.byId("riskUsersTable");

            oTable.getColumns().forEach(function (oColumn) {
                var sKey = columnKey(oColumn);

                if (!sKey) {
                    return;
                }

                var iRem = WIDTHS[sKey] || 12;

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
            oParams.filters.push(new Filter("Period", FilterOperator.EQ, q.period || ""));
            oParams.filters.push(new Filter("UserName", FilterOperator.EQ, q.user || "ALL"));
            oParams.filters.push(new Filter("RiskId", FilterOperator.EQ, q.riskId || ""));

            if (q.itemKey) {
                oParams.filters.push(new Filter("ItemKey", FilterOperator.EQ, q.itemKey));
            }

            if (q.module) {
                oParams.filters.push(new Filter("Module", FilterOperator.EQ, q.module));
            }

            if (q.domain) {
                oParams.filters.push(new Filter("Domain", FilterOperator.EQ, q.domain));
            }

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

            if (sUrl.indexOf(USERS.entity) < 0) {
                return;
            }

            var oResponse = oEvent.getParameter("response") || {};

            console.error("RiskUsers request failed:", sUrl, oResponse);
            MessageToast.show("Failed to load risk users (HTTP " + (oResponse.statusCode || "?") + ")");
        }

    });

});