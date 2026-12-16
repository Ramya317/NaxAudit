
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("naxverity.controller.dupVenTaxrep", {

        onInit: function () {

            var oVendorModel = new JSONModel({
                items: [],
                TotalVendors: 0,
                DupVendors: 0,
                UniqueVendors: 0,
                DupTaxNumbers: 0,
                DupPercentage: 0,
                UniquePercentage: 0
            });

            this.getView().setModel(oVendorModel, "VenDisModel");

            // Getting the model from the manifest
            var oModel = this.getOwnerComponent().getModel("sodModel");

            this.getView().setModel(oModel);

            this._loadVendorDistribution();
            this._loadTop5TaxNumbers();
        },

        // OData call and data preparation
        _loadVendorDistribution: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oView = this.getView();

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, "*"),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            oView.setBusy(true);

            oModel.read("/DuplicateTaxVenderSet", {

                filters: aFilters,

                success: function (oData) {

                    var oResult = (oData.results && oData.results.length > 0)
                        ? oData.results[0]
                        : {};

                    var aItems = [
                        {
                            VendorType: "Unique Vendors",
                            VendorCount: Number(oResult.UniqueVendors) || 0,
                            Percentage: Number(oResult.UniquePercentage) || 0,
                            color: "#2e9e3e"
                        },
                        {
                            VendorType: "Duplicate Vendors",
                            VendorCount: Number(oResult.DupVendors) || 0,
                            Percentage: Number(oResult.DupPercentage) || 0,
                            color: "#e5534b"
                        }
                    ];

                    aItems.forEach(function (oItem) {
                        oItem.label = oItem.VendorType + " (" +
                            oItem.VendorCount + " | " +
                            oItem.Percentage.toFixed(1) + "%)";
                    });

                    var oChartModel = oView.getModel("VenDisModel");

                    oChartModel.setData({
                        items: aItems,
                        TotalVendors: Number(oResult.TotalVendors) || 0,
                        DupVendors: Number(oResult.DupVendors) || 0,
                        UniqueVendors: Number(oResult.UniqueVendors) || 0,
                        DupTaxNumbers: Number(oResult.DupTaxNumbers) || 0,
                        DupPercentage: Number(oResult.DupPercentage) || 0,
                        UniquePercentage: Number(oResult.UniquePercentage) || 0,
                        MaxVendors:Number(oResult.MaxVendors)||0
                    });

                    this._loadVendorDistributionChart(aItems);

                    oView.setBusy(false);

                    console.log("Duplicate Vendor Tax Report:", oChartModel.getData());

                }.bind(this),

                error: function (oError) {

                    oView.setBusy(false);

                    MessageBox.error(
                        "Unable to load Vendor Distribution. Please try again."
                    );

                    console.error("Duplicate Vendor Tax Report Error:", oError);
                }
            });
        },

        // VizFrame chart configuration
        _loadVendorDistributionChart: function (aItems) {

            aItems = aItems || [];

            var oChart = this.byId("VenDisVizFrame");

            if (!oChart) {
                return;
            }

            oChart.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: true
                },

                legendGroup: {
                    layout: {
                        position: "right"
                    }
                },

                plotArea: {
                    dataLabel: {
                        visible: true,
                        type: "percentage"
                    }
                },

                tooltip: {
                    visible: true
                }
            });

            oChart.setVizScales([{
                feed: "color",
                palette: aItems.map(function (oItem) {
                    return oItem.color;
                })
            }]);
        },
        // Top 5 Duplicate tax numbers by vendors
        _loadTop5TaxNumbers: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel");

            var oTop5Model = new JSONModel({
                items: []
            });

            this.getView().setModel(oTop5Model, "top5countModel");

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, "*"),
                new Filter("Region", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, "TOP5_TAX")
            ];

            this.getView().setBusy(true);

            oModel.read("/DuplicateTaxVenderDetailSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            TaxNumber: oItem.TaxNumber,
                            DupCount: Number(oItem.DupCount) || 0
                        };
                    });

                    this.getView()
                        .getModel("top5countModel")
                        .setProperty("/items", aItems);

                    this._loadTop5TaxChart();

                    this.getView().setBusy(false);

                }.bind(this),

                error: function (oError) {

                    this.getView().setBusy(false);

                    MessageBox.error("Unable to load Top 5 Duplicate Tax Numbers.");

                    console.error(oError);
                }
            });
        },

        _loadTop5TaxChart: function () {

            var oChart = this.byId("top5VizFrame");

            if (!oChart) {
                return;
            }

            oChart.setVizProperties({
                title: {
                    visible: false
                },
                legend: {
                    visible: false
                },
                plotArea: {
                    dataLabel: {
                        visible: true
                    }
                },
                tooltip: {
                    visible: true
                }
            });
        },

        // SmartTable initialization
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            oSmartTable.setModel(
                this.getOwnerComponent().getModel("sodModel")
            );

            oSmartTable.rebindTable();
        },
        
        // SmartTable initialization
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            var oTable = oSmartTable.getTable();

            // Disable multiple row selection
            if (oTable.setSelectionMode) {
                oTable.setSelectionMode("None");
            }
        },

        // Before SmartTable binding
        onBeforeRebindTable: function (oEvent) {

            var mBindingParams = oEvent.getParameter("bindingParams");

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, "*"),
                new Filter("Region", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, "DETAILS")
            ];

            mBindingParams.filters = mBindingParams.filters || [];

            aFilters.forEach(function (oFilter) {
                mBindingParams.filters.push(oFilter);
            });

            console.log("Duplicate Vendor Tax Details:", mBindingParams.filters);
        },
        onPressTotVenTile: function(){
            this.getOwnerComponent().getRouter().navTo("TotVenDet");
        },
        onPressVenWithDupTaxNumTile:function(){
            this.getOwnerComponent().getRouter().navTo("venWithDupTaxNum");
        },
        onPressDuptaxNumTile:function(){
            this.getOwnerComponent().getRouter().navTo("dupTaxNumDet");
        },
        onPressMaxVenSInTaxTile:function(){
            this.getOwnerComponent().getRouter().navTo("maxVenDet");
        },
        // Navigate when Vendor Distribution chart is clicked
        onVendorDistributionSelect: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (aSelectedData && aSelectedData.length > 0) {

                var sVendorType = aSelectedData[0].data.Vendors;

                if (sVendorType === "Duplicate Vendors") {

                    this.getOwnerComponent().getRouter().navTo("venWithDupTaxNum");

                } else {

                    this.getOwnerComponent().getRouter().navTo("venDisDet", {
                        vendorType: encodeURIComponent(sVendorType)
                    });

                }
            }
        },
        // Navigate when a Top 5 Tax Number bar is clicked
        onTop5TaxNumberSelect: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (aSelectedData && aSelectedData.length > 0) {

                var oSelectedData = aSelectedData[0].data;

                // Get the selected Tax Number
                var sTaxNumber = oSelectedData["Tax Number"];

                if (!sTaxNumber) {
                    sTaxNumber = oSelectedData.TaxNumber;
                }

                if (sTaxNumber) {

                    console.log("Selected Tax Number:", sTaxNumber);

                    this.getOwnerComponent()
                        .getRouter()
                        .navTo("top5DupTaxNumDet", {
                            TaxNum: encodeURIComponent(sTaxNumber)
                        });
                }
            }
        }        
    });
});
