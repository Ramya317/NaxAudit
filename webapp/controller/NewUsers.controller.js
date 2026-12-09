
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

    function newUserState(sStatus) {

        if (sStatus === "Active") {
            return "Success";
        }

        return sStatus === "Deleted"
            ? "Error"
            : "None";
    }

    return Controller.extend(
        "project1.controller.NewUsers", {

        onInit: function () {

            this.getView().setModel(
                new JSONModel({
                    items: [],
                    count: 0,
                    rangeText: ""
                }),
                "newUsersModel"
            );

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteNewUsers")
                .attachPatternMatched(
                    this._loadUsers,
                    this
                );
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteNewUsers")
                .detachPatternMatched(
                    this._loadUsers,
                    this
                );
        },

        onNewUsersBack: function () {

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteView1", {}, true);
        },

        _loadUsers: function () {

            var oComponent =
                this.getOwnerComponent();

            var oNav =
                oComponent.getModel("newUsersNav");

            var oModel =
                oComponent.getModel("sodModel");

            var oNuModel =
                this.getView().getModel("newUsersModel");

            if (!oNav || !oModel) {

                MessageToast.show(
                    "Open New Users from the SoD dashboard"
                );

                this.onNewUsersBack();

                return;
            }

            var oData = oNav.getData();

            var aFilters = [
                "System",
                "CompanyCode",
                "Usertype",
                "Userstatus",
                "DateFrom",
                "DateTo"
            ].map(function (sKey) {

                return new Filter(
                    sKey,
                    FilterOperator.EQ,
                    oData[sKey]
                );
            });

            oNuModel.setData({
                items: [],
                count: 0,
                rangeText:
                    "Date Range: " +
                    oData.DateFrom +
                    " – " +
                    oData.DateTo
            });

            var oDetail =
                this.byId("sodNewUsersContent");

            oDetail.setBusy(true);

            oModel.read("/NewUsersDetailsSet", {

                filters: aFilters,

                success: function (oData) {

                    oDetail.setBusy(false);

                    var aRes = oData?.results || [];

                    var aRows = aRes.map(
                        function (o, i) {

                            var sName = (
                                (o.Firstname || "") +
                                " " +
                                (o.Lastname || "")
                            ).trim();

                            var sStatus =
                                o.Userstatus || "";

                            return {

                                no: String(i + 1),

                                userId:
                                    o.Userid || "",

                                name: sName,

                                email:
                                    o.Emailaddress || "",

                                status: sStatus,

                                state:
                                    newUserState(sStatus),

                                userType:
                                    o.Usertype || "",

                                department:
                                    o.Department || "",

                                createdOn:
                                    o.Createdon || "",

                                validFrom:
                                    o.Validfrom || "",

                                validTo:
                                    o.Validto || "",

                                system:
                                    o.System || ""
                            };
                        }
                    );

                    oNuModel.setSizeLimit(
                        Math.max(100, aRows.length)
                    );

                    oNuModel.setProperty(
                        "/items",
                        aRows
                    );

                    oNuModel.setProperty(
                        "/count",
                        aRows.length
                    );
                },

                error: function (oErr) {

                    oDetail.setBusy(false);

                    console.error(
                        "NewUsersDetails read failed:",
                        oErr
                    );

                    MessageToast.show(
                        "Failed to load New Users (HTTP " +
                        (oErr?.statusCode || "?") +
                        ")"
                    );
                }
            });
        }
    });
});
