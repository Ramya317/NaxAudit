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

        entitySet: "/NewUsersDetailsSet",

        // filter property = key in the newUsersNav model (data sent by the SoD dashboard)
        filters: ["System", "CompanyCode", "Usertype", "Userstatus", "DateFrom", "DateTo"],

        // backend property names
        fields: {
            userId: "Userid",
            firstName: "Firstname",
            lastName: "Lastname",
            email: "Emailaddress",
            status: "Userstatus",
            userType: "Usertype",
            department: "Department",
            createdOn: "Createdon",
            validFrom: "Validfrom",
            validTo: "Validto",
            system: "System"
        }
    };

    // Status text -> ObjectStatus state (anything else = "None")
    var STATUS_STATES = {
        Active: "Success",
        Deleted: "Error"
    };

    return Controller.extend("project1.controller.NewUsers", {

        onInit: function () {

            this.getView().setModel(new JSONModel({
                items: [],
                count: 0,
                rangeText: ""
            }), "newUsersModel");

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
            var oModel = oComponent.getModel(NEWUSERS.model);

            // opened directly (no data from the dashboard)
            if (!oNav || !oModel) {
                MessageToast.show("Open New Users from the SoD dashboard");
                this._goHome();
                return;
            }

            var oNavData = oNav.getData();

            this.getView().getModel("newUsersModel").setData({
                items: [],
                count: 0,
                rangeText: "Date Range: " + oNavData.DateFrom + " \u2013 " + oNavData.DateTo
            });

            this._readUsers(oModel, this._getFilters(oNavData));
        },

        // NEWUSERS.filters -> OData filters
        _getFilters: function (oNavData) {

            return NEWUSERS.filters.map(function (sKey) {
                return new Filter(sKey, FilterOperator.EQ, oNavData[sKey]);
            });
        },

        // Backend row -> table row
        _mapUser: function (o, i) {

            var F = NEWUSERS.fields;
            var sStatus = o[F.status] || "";

            return {
                no: String(i + 1),
                userId: o[F.userId] || "",
                name: ((o[F.firstName] || "") + " " + (o[F.lastName] || "")).trim(),
                email: o[F.email] || "",
                status: sStatus,
                state: STATUS_STATES[sStatus] || "None",
                userType: o[F.userType] || "",
                department: o[F.department] || "",
                createdOn: o[F.createdOn] || "",
                validFrom: o[F.validFrom] || "",
                validTo: o[F.validTo] || "",
                system: o[F.system] || ""
            };
        },

        // GET /NewUsersDetailsSet?$filter=...
        _readUsers: function (oModel, aFilters) {

            var oBox = this.byId("sodNewUsersContent");
            var oNuModel = this.getView().getModel("newUsersModel");

            oBox.setBusy(true);

            oModel.read(NEWUSERS.entitySet, {

                filters: aFilters,

                success: function (oResult) {

                    oBox.setBusy(false);

                    var aRows = ((oResult && oResult.results) || [])
                        .map(this._mapUser.bind(this));

                    // JSONModel shows 100 rows by default
                    oNuModel.setSizeLimit(Math.max(100, aRows.length));

                    oNuModel.setProperty("/items", aRows);
                    oNuModel.setProperty("/count", aRows.length);
                }.bind(this),

                error: function (oErr) {

                    oBox.setBusy(false);

                    console.error("NewUsersDetails read failed:", oErr);

                    MessageToast.show(
                        "Failed to load New Users (HTTP " +
                        ((oErr && oErr.statusCode) || "?") + ")"
                    );
                }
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