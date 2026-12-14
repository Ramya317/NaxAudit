sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast) {
    "use strict";

    // HomePage tile -> backend Category
    var SETS = {
        total: { title: "Total Users", category: "TOTAL" },
        active: { title: "Active Users", category: "ACTIVE" },
        dormant: { title: "Dormant Users", category: "DORMANT" },
        terminated: { title: "Terminated Users", category: "DELETED" }
    };

    return Controller.extend("naxverity.controller.View2", {

        onInit: function () {
            this.getView().setModel(new JSONModel({}), "usersModel");

            // SmartTable needs the OData model as default model
            this.getView().setModel(this.getOwnerComponent().getModel("sodModel"));

            // Page lo back arrow vaddu (shell lo default back arrow already vundi)
            var oPage = this.getView().findAggregatedObjects(true, function (o) {
                return o.isA("sap.m.Page");
            })[0];

            if (oPage) {
                oPage.setShowNavButton(false);
            }
            this.getOwnerComponent().getRouter()
                .getRoute("RouteView2")
                .attachPatternMatched(this._onMatched, this);
        },

        _onMatched: function (oEvent) {
            this._oCfg = SETS[oEvent.getParameter("arguments").type] || SETS.total;

            this.getView().getModel("usersModel")
                .setData({ title: this._oCfg.title, count: 0 });

            if (this._bReady) {
                this.byId("usersSmartTable").rebindTable();
            }
        },

        // SmartTable has read the $metadata
        onInitialise: function () {
            this._bReady = true;

            if (this._oCfg) {
                this.byId("usersSmartTable").rebindTable();
            }
        },

        // /UserDetailSet with Category, Usertype, CompanyCode
        onBeforeRebindTable: function (oEvent) {
            var oParams = oEvent.getParameter("bindingParams");
            var oNav = this.getOwnerComponent().getModel("userNav");
            var o = oNav ? oNav.getData() : {};
            var oUsers = this.getView().getModel("usersModel");

            oParams.filters.push(
                new Filter("Category", FilterOperator.EQ, this._oCfg.category),
                new Filter("Usertype", FilterOperator.EQ, o.userType || "*"),
                new Filter("CompanyCode", FilterOperator.EQ, o.company || "*")
            );

            oParams.events = {
                // page title count
                change: function (oChange) {
                    oUsers.setProperty("/count", oChange.getSource().getLength());
                },
                dataReceived: function (oData) {
                    if (!oData.getParameter("data")) {
                        MessageToast.show("Failed to load users");
                    }
                }
            };
        },

        // User ID click chesthe matrame View3
        onUserPress: function (oEvent) {
            var oUser = oEvent.getSource().getBindingContext().getObject();

            this.getOwnerComponent().getRouter().navTo("RouteView3", {
                system: encodeURIComponent(oUser.SystemName || "SHD"),
                userId: encodeURIComponent(oUser.Bname)
            });
        },

        // View2.view.xml lo navButtonPress="onNavBack" vunte error raakunda (arrow hidden)
        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteHomePage");
        }
    });
});