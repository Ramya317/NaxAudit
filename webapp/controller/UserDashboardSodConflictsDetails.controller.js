sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (
    Controller,
    History,
    Filter,
    FilterOperator
) {
    "use strict";

    var CLIENT = "100";

    return Controller.extend("naxverity.controller.UserDashboardSodConflictsDetails", {

        onInit: function () {

            // SmartTable (entitySet SODConflictRoleSet) ki default model = sodModel
            this.getView().setModel(
                this.getOwnerComponent().getModel("sodModel")
            );

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteUserDashboardSodConflictsDetails")
                .attachPatternMatched(this._onMatched, this);
        },

        onExit: function () {

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteUserDashboardSodConflictsDetails")
                .detachPatternMatched(this._onMatched, this);
        },

        // ROUTE MATCHED  (view3 nunchi system + userId vastayi)

        _onMatched: function (oEvent) {

            var oArgs = oEvent.getParameter("arguments");

            this._sSystem = decodeURIComponent(oArgs.system);

            this._sUserId = decodeURIComponent(oArgs.userId);

            var oTable = this.byId("userDashSodDetailsTable");

            oTable.setHeader("SoD Conflicts - " + this._sUserId);

            // SmartTable metadata load ayyaka matrame rebind cheyyali
            if (oTable.isInitialised()) {

                oTable.rebindTable(true);

            } else {

                oTable.attachEventOnce("initialise", function () {

                    oTable.rebindTable(true);
                });
            }
        },

        // SAME ENTITY SET (SODConflictRoleSet) + USER FILTERS
        // $filter=Systemid eq 'SHD' and Client eq '100' and Uname eq 'PRAVALLIKA'

        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            oBindingParams.filters.push(
                new Filter("Systemid", FilterOperator.EQ, this._sSystem),
                new Filter("Client", FilterOperator.EQ, CLIENT),
                new Filter("Uname", FilterOperator.EQ, this._sUserId)
            );
        },

        // BACK

        onNavBack: function () {

            var sPreviousHash = History.getInstance().getPreviousHash();

            if (sPreviousHash !== undefined) {

                window.history.go(-1);

            } else {

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("RouteView3", {

                        system: this._sSystem,

                        userId: this._sUserId

                    }, true);
            }
        }

    });

});