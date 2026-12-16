
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.venDisDet", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            this.getView().setModel(oModel);

            this._sCategory = "UNIQUE_VENDOR";

            this.getOwnerComponent()
                .getRouter()
                .getRoute("venDisDet")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {

            var sVendorType = oEvent.getParameter("arguments").vendorType;

            console.log("Selected Vendor Type:", sVendorType);

            // Fixed category for Unique Vendors
            this._sCategory = "UNIQUE_VENDOR";
        },

        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();
            var oTable = oSmartTable.getTable();

            if (oTable && oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }

            oSmartTable.rebindTable();
        },

        onBeforeRebindTable: function (oEvent) {

            var mBindingParams = oEvent.getParameter("bindingParams");

            mBindingParams.filters.push(
                new Filter("Country", FilterOperator.EQ, "*")
            );

            mBindingParams.filters.push(
                new Filter("TaxNumber", FilterOperator.EQ, "*")
            );

            mBindingParams.filters.push(
                new Filter("Region", FilterOperator.EQ, "*")
            );

            mBindingParams.filters.push(
                new Filter("Category", FilterOperator.EQ, this._sCategory)
            );
        }

    });
});
