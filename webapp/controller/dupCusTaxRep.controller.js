
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.dupCusTaxRep", {

        onInit: function () {

            var oCustomerModel = new JSONModel({
                TotalCustomers: 0,
                DuplicateCustomers: 0,
                DupTaxNumbers: 0,
                MaxCustomers: 0,
                items: []
            });

            this.getView().setModel(oCustomerModel, "CusDisModel");

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            this.getView().setModel(oModel);

            this._loadTotalCustomers();
            this._loadDuplicateCustomers();
            this._loadDuplicateTaxNumbers();
            this._loadMaxCustomers();
            this._loadTop5DuplicateTaxNumbers();
            this._loadDuplicateCustomersByCountry();
            this._loadCustomerDistribution();
        },

        // Set Busy State for Individual Controls
        _setBusy: function (sControlId, bBusy) {

            var oControl = this.byId(sControlId);

            if (oControl) {
                oControl.setBusy(bBusy);
            }
        },

        // Load Total Customers Count
        _loadTotalCustomers: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oCustomerModel = this.getView().getModel("CusDisModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "TOTAL"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            // Show individual tile busy indicator
            this._setBusy("totalCustomersTile", true);

            oModel.read("/CustomerTaxDetailSet/$count", {

                filters: aFilters,

                success: function (oData) {

                    var iTotalCustomers = Number(oData) || 0;

                    oCustomerModel.setProperty(
                        "/TotalCustomers",
                        iTotalCustomers
                    );

                    console.log("Total Customers:", iTotalCustomers);

                    // Hide individual tile busy indicator
                    this._setBusy("totalCustomersTile", false);

                }.bind(this),

                error: function (oError) {

                    // Hide individual tile busy indicator
                    this._setBusy("totalCustomersTile", false);

                    MessageBox.error(
                        "Unable to load Total Customers count."
                    );

                    console.error("Total Customers Error:", oError);
                }.bind(this)
            });
        },
        // Load Customers With Duplicate Tax Numbers Count
        _loadDuplicateCustomers: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oCustomerModel = this.getView().getModel("CusDisModel");

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "DUPCUST"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            // Show busy indicator for duplicate customers tile
            this._setBusy("_IDGenGenericTile5", true);

            oModel.read("/CustomerTaxDetailSet/$count", {

                filters: aFilters,

                success: function (oData) {

                    var iDuplicateCustomers = Number(oData) || 0;

                    oCustomerModel.setProperty(
                        "/DuplicateCustomers",
                        iDuplicateCustomers
                    );

                    console.log("Customers With Duplicate Tax Numbers:", iDuplicateCustomers);

                    // Hide busy indicator
                    this._setBusy("_IDGenGenericTile5", false);

                }.bind(this),

                error: function (oError) {

                    this._setBusy("_IDGenGenericTile5", false);

                    MessageBox.error(
                        "Unable to load Customers With Duplicate Tax Numbers count."
                    );

                    console.error("Duplicate Customers Error:", oError);

                }.bind(this)
            });
        },

        // Load Duplicate Tax Numbers Count
        _loadDuplicateTaxNumbers: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oCustomerModel = this.getView().getModel("CusDisModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "DUPTAX"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            // Show busy indicator for Duplicate Tax Numbers tile
            this._setBusy("_IDDupCusTaxTile6", true);

            oModel.read("/CustomerTaxDetailSet/$count", {

                filters: aFilters,

                success: function (oData) {

                    var iDupTaxNumbers = Number(oData) || 0;

                    oCustomerModel.setProperty(
                        "/DupTaxNumbers",
                        iDupTaxNumbers
                    );

                    console.log("Duplicate Tax Numbers:", iDupTaxNumbers);

                    // Hide busy indicator
                    this._setBusy("_IDDupCusTaxTile6", false);

                }.bind(this),

                error: function (oError) {

                    this._setBusy("_IDDupCusTaxTile6", false);

                    MessageBox.error(
                        "Unable to load Duplicate Tax Numbers count."
                    );

                    console.error("Duplicate Tax Numbers Error:", oError);

                }.bind(this)
            });
        },

        // Load Maximum Customers for a Single Tax Number
        _loadMaxCustomers: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oCustomerModel = this.getView().getModel("CusDisModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var aFilters = [
                new Filter("Detailtype", FilterOperator.EQ, "MAXCUST"),
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("Taxnumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "")
            ];

            // Show busy indicator for Max Customers tile
            this._setBusy("_IDmaxCusSinTaxNum", true);

            oModel.read("/CustomerTaxDetailSet/$count", {

                filters: aFilters,

                success: function (oData) {

                    var iMaxCustomers = Number(oData) || 0;

                    oCustomerModel.setProperty(
                        "/MaxCustomers",
                        iMaxCustomers
                    );

                    console.log("Max Customers for a Single Tax Number:", iMaxCustomers);

                    // Hide busy indicator
                    this._setBusy("_IDmaxCusSinTaxNum", false);

                }.bind(this),

                error: function (oError) {

                    this._setBusy("_IDmaxCusSinTaxNum", false);

                    MessageBox.error(
                        "Unable to load Max Customers for a Single Tax Number."
                    );

                    console.error("Max Customers Error:", oError);

                }.bind(this)
            });
        },
        // Load Top 5 Duplicate Tax Numbers
        _loadTop5DuplicateTaxNumbers: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var oVizFrame = this.byId("_IDGenVizFrame1");

            if (oVizFrame) {
                oVizFrame.setBusy(true);
            }

            var oTop5Model = new JSONModel({
                items: []
            });

            this.getView().setModel(oTop5Model, "top5countModel");

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, ""),
                new Filter("TaxNumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "")
            ];

            oModel.read("/TopDuplicateCustTaxDetailsSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            TaxNumber: oItem.TaxNumber,
                            Cust_Count: Number(oItem.Cust_Count) || 0
                        };
                    });

                    oTop5Model.setProperty("/items", aItems);
                    this._configureTop5TaxNumberVizFrame();
                    console.log("Top 5 Duplicate Tax Numbers:", aItems);

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }
                }.bind(this),

                error: function (oError) {

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                    MessageBox.error(
                        "Unable to load Top 5 Duplicate Tax Numbers."
                    );

                    console.error("Top 5 Tax Number Error:", oError);
                }.bind(this)
            });
        },
        // Configure Top 5 Duplicate Tax Numbers VizFrame
        _configureTop5TaxNumberVizFrame: function () {

            var oVizFrame = this.byId("_IDGenVizFrame1");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({

                title: {
                    visible: false,
                    text: "Top 5 Duplicate Tax Numbers"
                },

                legend: {
                    visible: false
                },

                plotArea: {
                    // colorPalette: [
                    //     "#5899DA",
                    //     "#E8743B",
                    //     "#19A979",
                    //     "#ED4A7B",
                    //     "#945ECF"
                    // ],

                    dataLabel: {
                        visible: true,
                        showTotal: true,
                        
                    },

                    // drawingEffect: "glossy"
                },

                valueAxis: {
                    title: {
                        visible: true,
                        text: "Customer Count"
                    },
                    // label: {
                    //     formatString: "#,##0"
                    // }
                },

                categoryAxis: {
                    title: {
                        visible: true,
                        text: "Tax Number"
                    },
                    // label: {
                    //     rotation: "auto"
                    // }
                },

                // interaction: {
                //     selectability: {
                //         mode: "single"
                //     }
                // },

                tooltip: {
                    visible: true
                }

            });
        },
        // Load Duplicate Customers By Country
        _loadDuplicateCustomersByCountry: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            var oVizFrame = this.byId("_IDGerame1");

            if (oVizFrame) {
                oVizFrame.setBusy(true);
            }

            var oCountryModel = new JSONModel({
                items: []
            });

            this.getView().setModel(oCountryModel, "dupCountryModel");

            var aFilters = [
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, ""),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            oModel.read("/DupCustByCountrySet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            Country: oItem.Country,
                            Cust_Count: Number(oItem.Cust_Count) || 0
                        };
                    });

                    oCountryModel.setProperty("/items", aItems);

                    console.log("Duplicate Customers By Country:", aItems);

                    this._configureDuplicateCustomersByCountryVizFrame();

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                }.bind(this),

                error: function (oError) {

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                    MessageBox.error(
                        "Unable to load Duplicate Customers By Country."
                    );

                    console.error("Duplicate Customers By Country Error:", oError);
                }
            });
        },

        // Configure Duplicate Customers By Country VizFrame
        _configureDuplicateCustomersByCountryVizFrame: function () {

            var oVizFrame = this.byId("_IDGerame1");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: false
                },

                plotArea: {
                    dataLabel: {
                        visible: true,
                        showTotal: false,
                        // formatString: "#,##0"
                    }
                }
            });
        },
        // Load Customer Distribution for Donut Chart
        _loadCustomerDistribution: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oCustomerModel = this.getView().getModel("CusDisModel");

            var oVizFrame = this.byId("VenDisVizFr");

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            if (oVizFrame) {
                oVizFrame.setBusy(true);
            }

            var aFilters = [
                new Filter("ChartType", FilterOperator.EQ, "DIST"),
                new Filter("Country", FilterOperator.EQ, "*"),
                new Filter("TaxNumber", FilterOperator.EQ, "*"),
                new Filter("Region", FilterOperator.EQ, "*")
            ];

            oModel.read("/DupCusTaxChartSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {

                        return {
                            Label: oItem.Label,
                            TotalCount: Number(oItem.TotalCount) || 0,
                            CustomerCount: Number(oItem.CustomerCount) || 0,
                            Percentage: Number(oItem.Percentage) || 0
                        };

                    });

                    // Set donut chart data
                    oCustomerModel.setProperty("/items", aItems);

                    console.log("Customer Distribution Data:", aItems);

                    this._configureCustomerDistributionVizFrame();

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                }.bind(this),

                error: function (oError) {

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                    MessageBox.error("Unable to load Customer Distribution.");

                    console.error("Customer Distribution Error:", oError);

                }.bind(this)
            });
        },

        // Configure Customer Distribution Donut Chart
        _configureCustomerDistributionVizFrame: function () {

            var oVizFrame = this.byId("VenDisVizFr");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: true,
                    position: "bottom"
                },

                plotArea: {
                    dataLabel: {
                        visible: true,
                        // showTotal: false,
                        // formatString: "#,##0"
                    }
                },

                // interaction: {
                //     selectability: {
                //         mode: "single"
                //     }
                // },

                tooltip: {
                    visible: true
                }

            });
        },
        // Handle Country Chart Selection
        
        onDuplicateCountrySelect: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (!aSelectedData || !aSelectedData.length) {
                return;
            }

            var oSelectedData = aSelectedData[0].data;
            var sCountry = oSelectedData.Country;

            console.log("Selected Country:", sCountry);

            this.getOwnerComponent().getRouter().navTo(
                "dupCusTaxTop5ByCouDet",
                {
                    ChartType: "DCUS",
                    Country: sCountry
                }
            );
        },
        onTop5TaxNumberSelect: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (!aSelectedData || !aSelectedData.length) {
                return;
            }

            var sTaxNumber = aSelectedData[0].data.TaxNumber;

            this.getOwnerComponent().getRouter().navTo(
                "dupCusTaxTop5ByCouDet",
                {
                    ChartType: "TOP5",
                    TaxNumber: sTaxNumber
                }
            );
        },

        // Handle Customer Distribution Donut Chart Selection
        onCusDistributionSelect: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (!aSelectedData || !aSelectedData.length) {
                return;
            }

            var sSelectedLabel = aSelectedData[0].data.Customers;

            console.log("Selected Customer Category:", sSelectedLabel);

            var sChartType = "";

            if (sSelectedLabel === "Unique Customers") {
                sChartType = "UNIDET";
            } else if (sSelectedLabel === "Duplicate Customers") {
                sChartType = "DUCU";
            } else {
                MessageBox.error("Invalid customer category selected.");
                return;
            }

            this.getOwnerComponent().getRouter().navTo(
                "dupCusTaxTop5ByCouDet",
                {
                    ChartType: sChartType
                }
            );
        },
        onPressTotCusTile:function(){
            this.getOwnerComponent().getRouter().navTo("totCusRepDet");
        },
        onPressCusWithDupTaxNumTile:function(){
            this.getOwnerComponent().getRouter().navTo("cusWithDupTaxRepDet");
        },
        onPressDupTaxNumTile:function(){
            this.getOwnerComponent().getRouter().navTo("dupcusTaxNumDet");
        },
        onPressMaxCusInTaxTile:function(){
            this.getOwnerComponent().getRouter().navTo("maxCusBySinTaxNumDet")
        }
    });
});
