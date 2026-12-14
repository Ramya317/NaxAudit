sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast
) {
    "use strict";

    // SoD Conflicts details: ZAPI_NAX_AUDIT_SRV / SodConflictdataSet
    // GET /SodConflictdataSet?$filter=Sysid eq 'SHD'&$format=json
    var CONFLICTS = {
        route: "RouteSodConflictsDetails",
        homeRoute: "RouteHomePage",

        // models set on the component
        model: "sodModel",
        nav: "conflictsNav",

        // filter property (backend) = key in the conflictsNav model
        filters: [
            { path: "Sysid", navKey: "System" }
        ],

        // Backend criticality code -> display text + ObjectStatus state
        criticality: {
            "C": { text: "Critical", state: "Error" },
            "H": { text: "High", state: "Warning" },
            "M": { text: "Medium", state: "Warning" },
            "L": { text: "Low", state: "Success" }
        }
    };

    return Controller.extend("naxverity.controller.SodConflictsDetails", {

        onInit: function () {

            this.getView().setModel(new JSONModel({
                subtitle: ""
            }), "conflictsModel");

            // SmartTable needs the OData model as default model (for $metadata)
            this.getView().setModel(
                this.getOwnerComponent().getModel(CONFLICTS.model));

            this.getOwnerComponent()
                .getRouter()
                .getRoute(CONFLICTS.route)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute(CONFLICTS.route)
                .detachPatternMatched(this._onMatched, this);
        },

        // Route matched: data comes from the SoD dashboard through the conflictsNav model
        _onMatched: function () {

            var oComponent = this.getOwnerComponent();
            var oNav = oComponent.getModel(CONFLICTS.nav);
            var oModel = oComponent.getModel(CONFLICTS.model);

            // opened directly (no data from the dashboard)
            if (!oNav || !oModel) {
                MessageToast.show("Open SoD Conflicts from the SoD dashboard");
                this._goHome();
                return;
            }

            var oNavData = oNav.getData();

            this.getView().getModel("conflictsModel").setData({
                subtitle: "System: " + oNavData.System
            });

            if (this._bReady) {
                this.byId("conflictsSmartTable").rebindTable();
            }
        },

        // SmartTable has read the $metadata
        onInitialise: function () {

            this._bReady = true;

            if (this.getOwnerComponent().getModel(CONFLICTS.nav)) {
                this.byId("conflictsSmartTable").rebindTable();
            }
        },

        // GET /SodConflictdataSet?$filter=Sysid eq '<System>'
        onBeforeRebindTable: function (oEvent) {

            var oParams = oEvent.getParameter("bindingParams");
            var oNavData = this.getOwnerComponent().getModel(CONFLICTS.nav).getData();

            CONFLICTS.filters.forEach(function (f) {
                oParams.filters.push(
                    new Filter(f.path, FilterOperator.EQ, oNavData[f.navKey]));
            });

            oParams.events = {
                dataReceived: function (oData) {
                    if (!oData.getParameter("data")) {
                        MessageToast.show("Failed to load SoD Conflicts");
                    }
                }
            };
        },

        formatCriticality: function (v) {

            var sCode = String(v || "").trim();
            var oCrit = CONFLICTS.criticality[sCode.toUpperCase()];

            return oCrit ? oCrit.text : sCode;
        },

        formatState: function (v) {

            var oCrit = CONFLICTS.criticality[String(v || "").trim().toUpperCase()];

            return oCrit ? oCrit.state : "None";
        },

        // Only used when the page is opened without dashboard data
        _goHome: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo(CONFLICTS.homeRoute, {}, true);
        }

    });

});