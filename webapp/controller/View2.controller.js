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
            this.getView().setModel(new JSONModel({ items: [] }), "usersModel");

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
            var oCfg = SETS[oEvent.getParameter("arguments").type] || SETS.total;
            var oNav = this.getOwnerComponent().getModel("userNav");
            var o = oNav ? oNav.getData() : {};
            var oView = this.getView();
            var oUsers = oView.getModel("usersModel");
            var iRequest = this._iRequest = (this._iRequest || 0) + 1;

            oUsers.setData({ title: oCfg.title, count: 0, items: [] });
            this.byId("usersTable").setFirstVisibleRow(0);
            oView.setBusy(true);

            this.getOwnerComponent().getModel("sodModel").read("/UserDetailSet", {
                filters: [
                    new Filter("Category", FilterOperator.EQ, oCfg.category),
                    new Filter("Usertype", FilterOperator.EQ, o.userType || "*"),
                    new Filter("CompanyCode", FilterOperator.EQ, o.company || "*")
                ],
                success: function (oData) {
                    if (iRequest !== this._iRequest) {
                        return;
                    }
                    var aRows = oData.results || [];

                    oView.setBusy(false);
                    oUsers.setData({ title: oCfg.title, count: aRows.length, items: aRows });
                }.bind(this),
                error: function (oErr) {
                    oView.setBusy(false);
                    MessageToast.show("Failed to load users (HTTP " + oErr.statusCode + ")");
                }
            });
        },

        // User ID click chesthe matrame View3
        onUserPress: function (oEvent) {
            var oUser = oEvent.getSource().getBindingContext("usersModel").getObject();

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