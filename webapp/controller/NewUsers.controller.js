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

    // New Users details: ZAPI_NAX_AUDIT_SRV / NewUsersDetailsSet
    var NEWUSERS = {
        route: "RouteNewUsers",
        homeRoute: "RouteHomePage",

        // models set on the component
        model: "sodModel",
        nav: "newUsersNav",

        // filter property = key in the newUsersNav model (data sent by the SoD dashboard)
        filters: ["System", "CompanyCode", "Usertype", "Userstatus", "DateFrom", "DateTo"]
    };

    // Status text -> ObjectStatus state (anything else = "None")
    var STATUS_STATES = {
        Active: "Success",
        Deleted: "Error"
    };

    return Controller.extend("project1.controller.NewUsers", {

        onInit: function () {

            this.getView().setModel(new JSONModel({
                rangeText: ""
            }), "newUsersModel");

            // SmartTable needs the OData model as default model
            this.getView().setModel(
                this.getOwnerComponent().getModel(NEWUSERS.model));

            this.getOwnerComponent()
                .getRouter()
                .getRoute(NEWUSERS.route)
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute(NEWUSERS.route)
                .detachPatternMatched(this._onMatched, this);
        },

        // Route matched: data comes from the SoD dashboard through the newUsersNav model
        _onMatched: function () {

            var oComponent = this.getOwnerComponent();
            var oNav = oComponent.getModel(NEWUSERS.nav);

            // opened directly (no data from the dashboard)
            if (!oNav || !oComponent.getModel(NEWUSERS.model)) {
                MessageToast.show("Open New Users from the SoD dashboard");
                this._goHome();
                return;
            }

            var oNavData = oNav.getData();

            this.getView().getModel("newUsersModel").setData({
                rangeText: "Date Range: " + oNavData.DateFrom + " \u2013 " + oNavData.DateTo
            });

            if (this._bReady) {
                this.byId("newUsersSmartTable").rebindTable();
            }
        },

        // SmartTable has read the $metadata
        onInitialise: function () {

            this._bReady = true;

            if (this.getOwnerComponent().getModel(NEWUSERS.nav)) {
                this.byId("newUsersSmartTable").rebindTable();
            }
        },

        // GET /NewUsersDetailsSet?$filter=...
        onBeforeRebindTable: function (oEvent) {

            var oParams = oEvent.getParameter("bindingParams");
            var oNavData = this.getOwnerComponent().getModel(NEWUSERS.nav).getData();

            NEWUSERS.filters.forEach(function (sKey) {
                oParams.filters.push(
                    new Filter(sKey, FilterOperator.EQ, oNavData[sKey]));
            });

            oParams.events = {
                dataReceived: function (oData) {
                    if (!oData.getParameter("data")) {
                        MessageToast.show("Failed to load New Users");
                    }
                }
            };
        },

        formatName: function (sFirst, sLast) {

            return ((sFirst || "") + " " + (sLast || "")).trim();
        },

        formatState: function (sStatus) {

            return STATUS_STATES[sStatus] || "None";
        },
                // User ID click -> View3
        onUserPress: function (oEvent) {
            var oUser = oEvent.getSource().getBindingContext().getObject();

            this.getOwnerComponent().getRouter().navTo("RouteView3", {
                system: encodeURIComponent(oUser.System || "SHD"),
                userId: encodeURIComponent(oUser.Userid)
            });
        },

        // Only used when the page is opened without dashboard data
        _goHome: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo(NEWUSERS.homeRoute, {}, true);
        }

    });

});