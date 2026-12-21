
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.dupCusTaxTop5ByCouDet", {

        onInit: function () {

            // Get OData V2 model from manifest.json
            this._oModel = this.getOwnerComponent().getModel("sodModel");

            if (!this._oModel) {
                MessageBox.error("OData model sodModel is not available.");
                return;
            }

            // Assign OData model as the SmartTable's default model
            var oSmartTable = this.byId("Id_dupCusTaxTop5ByCouDet");

            if (oSmartTable) {
                oSmartTable.setModel(this._oModel);
            }

            this._mRouteFilters = {
                ChartType: "",
                Country: "*",
                TaxNumber: "*"
            };

            this._bSmartTableInitialized = false;
            this._bRouteMatched = false;

            this.getOwnerComponent().getRouter()
                .getRoute("dupCusTaxTop5ByCouDet")
                .attachPatternMatched(this._onRouteMatched, this);
        },        
        _onRouteMatched: function (oEvent) {

            var oArgs = oEvent.getParameter("arguments");

            var sChartType = oArgs.ChartType;
            var sCountry = oArgs.Country || "*";
            var sTaxNumber = oArgs.TaxNumber || "*";

            if (sChartType === "TOP5") {

                this._mRouteFilters = {
                    ChartType: "TOP5",
                    Country: "*",
                    TaxNumber: sTaxNumber
                };

            } else if (sChartType === "DCUS") {

                this._mRouteFilters = {
                    ChartType: "DCUS",
                    Country: sCountry,
                    TaxNumber: "*"
                };

            } else if (sChartType === "UNIDET") {

                this._mRouteFilters = {
                    ChartType: "UNIDET",
                    Country: "*",
                    TaxNumber: "*"
                };

            } else if (sChartType === "DUCU") {

                this._mRouteFilters = {
                    ChartType: "DUCU",
                    Country: "*",
                    TaxNumber: "*"
                };

            } else {
                MessageBox.error("Invalid chart type: " + sChartType);
                return;
            }

            this._bRouteMatched = true;

            this._rebindIfReady();
        },

        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            this._bSmartTableInitialized = true;

            // Ensure model is assigned
            oSmartTable.setModel(this._oModel);

            var oTable = oSmartTable.getTable();

            if (oTable) {
                oTable.setSelectionMode("None");
            }

            this._rebindIfReady();
        },        
        _rebindIfReady: function () {

            // Wait until both SmartTable initialization and route matching are completed
            if (!this._bSmartTableInitialized || !this._bRouteMatched) {
                return;
            }

            // Get SmartTable instance
            var oSmartTable = this.byId("Id_dupCusTaxTop5ByCouDet");

            if (!oSmartTable) {
                console.error("SmartTable not found.");
                return;
            }

            var sChartType = this._mRouteFilters.ChartType;
            var sHeader = "";

            switch (sChartType) {

                case "TOP5":
                    sHeader = "Top 5 Duplicate Tax Numbers - Details";
                    break;

                case "DCUS":
                    sHeader = "Duplicate Customers by Country - Details";
                    break;

                case "UNIDET":
                    sHeader = "Unique Customers - Details";
                    break;

                case "DUCU":
                    sHeader = "Duplicate Customers - Details";
                    break;
            }

            // Set dynamic table header
            oSmartTable.setHeader(sHeader);

            console.log("OData Model:", this._oModel);
            console.log("Route Filters:", this._mRouteFilters);

            // Reset route flag before triggering rebind
            this._bRouteMatched = false;

            // Trigger SmartTable binding
            oSmartTable.rebindTable();
        },

        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");
            var oFilters = this._mRouteFilters;

            if (!oFilters || !oFilters.ChartType) {
                return;
            }

            var aFilters = [
                new Filter("ChartType", FilterOperator.EQ, oFilters.ChartType),
                new Filter("Country", FilterOperator.EQ, oFilters.Country),
                new Filter("TaxNumber", FilterOperator.EQ, oFilters.TaxNumber),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            oBindingParams.filters =
                (oBindingParams.filters || []).concat(aFilters);

            console.log("Applied OData Filters:", aFilters);
        }

    });
});
